import { useState, useRef, useEffect, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, LogIn, Send, Star, X, Camera } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthContext } from '../hooks/useAuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { compressImageFile } from '../lib/imageCompress';

const MAX_PHOTOS = 5;

const ReviewAuthPrompt = () => (
  <div className="ss-empty-box" style={{ padding: '28px' }}>
    <h4 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '20px', color: 'var(--text-primary)', marginBottom: '6px' }}>
      Share Your Experience
    </h4>
    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '18px' }}>
      Sign in to write a review and upload trail photos
    </p>
    <Link to="/login" className="ss-btn-primary">
      <LogIn size={15} /> Sign In
    </Link>
  </div>
);

interface ReviewFormProps {
  trekId: string;
  onReviewSuccess?: () => void;
}

interface QueuedPhoto {
  file: File;
  url: string;
}

const ReviewForm = ({ trekId, onReviewSuccess }: ReviewFormProps) => {
  const { user } = useAuthContext();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [hover, setHover] = useState(0);
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [photos]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files || []);
    if (!incoming.length) return;
    setError(null);
    setPhotos((prev) => {
      const remaining = MAX_PHOTOS - prev.length;
      const toAdd = incoming.slice(0, Math.max(0, remaining)).map((file) => ({
        file,
        url: URL.createObjectURL(file),
      }));
      if (incoming.length > remaining) {
        setError(`You can attach up to ${MAX_PHOTOS} photos per review.`);
      }
      return [...prev, ...toAdd];
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!rating) {
      setError('Please select a star rating.');
      return;
    }

    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append('trekId', trekId);
    formData.append('rating', String(rating));
    formData.append('comment', comment);
    const compressed = await Promise.all(photos.map((p) => compressImageFile(p.file, 1600, 0.85)));
    compressed.forEach((file) => formData.append('photos', file));

    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        token: user.token,
        body: formData,
      });
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      setComment('');
      setRating(0);
      setPhotos([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (onReviewSuccess) onReviewSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Submission failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return <ReviewAuthPrompt />;

  return (
    <div className="ss-card" style={{ padding: '24px', background: 'var(--bg-secondary)' }}>
      <div style={{ marginBottom: '16px' }}>
        <h4 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '20px', color: 'var(--text-primary)', marginBottom: '3px' }}>
          Write a Review
        </h4>
        <p className="ss-muted-note">Posting as {user.name} · Attach up to {MAX_PHOTOS} trail photos</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
          <div style={{ display: 'flex', gap: 'clamp(2px, 1vw, 6px)', padding: '10px clamp(6px, 3vw, 18px)', background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                key={val}
                type="button"
                aria-label={`Rate ${val} out of 5`}
                onMouseEnter={() => setHover(val)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(val)}
                onTouchStart={() => { setHover(val); setRating(val); }}
                onTouchEnd={() => setHover(0)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px', transition: 'transform 0.15s' }}
              >
                <Star
                  size={25}
                  fill={(hover || rating) >= val ? 'var(--accent-amber)' : 'none'}
                  style={{ color: (hover || rating) >= val ? 'var(--accent-amber)' : 'var(--border-primary)', transition: 'all 0.15s' }}
                />
              </button>
            ))}
          </div>
          <span className="ss-kicker" style={{ color: 'var(--text-faint)' }}>
            {rating > 0 ? `${rating} / 5 stars` : 'Select a rating'}
          </span>
        </div>

        <textarea
          placeholder="Share trail conditions, campsite tips, water availability, or recent changes…"
          rows={4}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="ss-textarea"
        />

        <div>
          <input
            type="file"
            hidden
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            ref={fileInputRef}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ss-btn-ghost-sm"
              disabled={photos.length >= MAX_PHOTOS}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={14} /> {photos.length ? `Add Photos (${photos.length}/${MAX_PHOTOS})` : 'Add Trail Photos'}
            </button>

            {photos.map((photo, idx) => (
              <div key={photo.url} className="review-upload-thumb">
                <img src={photo.url} alt={`Upload preview ${idx + 1}`} />
                <button type="button" onClick={() => removePhoto(idx)} aria-label={`Remove photo ${idx + 1}`}>
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="ss-alert-error" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="ss-btn-primary" style={{ width: '100%', padding: '12px' }}>
          <Send size={14} />
          {loading ? 'Submitting…' : 'Post Review'}
        </button>
      </form>
    </div>
  );
};

export default ReviewForm;
