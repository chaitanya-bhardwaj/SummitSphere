import { useCallback, useEffect, useRef, useState, type Dispatch, type MouseEvent, type SetStateAction } from 'react';
import { useAuthContext } from '../hooks/useAuthContext';
import { apiFetch, ApiError } from '../lib/api';
import type { Review, ToastState, Trek } from '../types';
import { Star, Flag, Trash2, CheckCircle, Image as ImageIcon, X, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';

interface PhotoLightboxProps {
  photos: string[];
  captions?: string[];
  startIndex: number;
  onClose: () => void;
}

export const PhotoLightbox = ({ photos, captions, startIndex, onClose }: PhotoLightboxProps) => {
  const [current, setCurrent] = useState(startIndex);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const prev = useCallback(() => setCurrent((i) => (i - 1 + photos.length) % photos.length), [photos.length]);
  const next = useCallback(() => setCurrent((i) => (i + 1) % photos.length), [photos.length]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  }, [onClose, prev, next]);

  const handleBackdropClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9000,
        background: 'rgba(0,0,0,0.92)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <button
        ref={closeBtnRef}
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        style={{
          position: 'absolute',
          top: '16px',
          right: '16px',
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          background: 'rgba(0,0,0,0.68)',
          border: '1px solid rgba(255,255,255,0.28)',
          color: 'white',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2,
        }}
      >
        <X size={18} />
      </button>

      {photos.length > 1 && (
        <button
          type="button"
          onClick={prev}
          aria-label="Previous photo"
          className="hidden sm:flex"
          style={{
            position: 'absolute',
            left: '20px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            background: 'rgba(0,0,0,0.68)',
            border: '1px solid rgba(255,255,255,0.28)',
            color: 'white',
            cursor: 'pointer',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChevronLeft size={22} />
        </button>
      )}

      <div style={{ maxWidth: '92vw', maxHeight: '86vh', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
        <img
          src={photos[current]}
          alt={captions?.[current] || `Photo ${current + 1}`}
          style={{ maxWidth: '100%', maxHeight: '68vh', borderRadius: '12px', objectFit: 'contain', boxShadow: '0 24px 80px rgba(0,0,0,0.6)' }}
        />
        {captions?.[current] && (
          <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.82)', textAlign: 'center', maxWidth: '640px', lineHeight: 1.45 }}>
            {captions[current]}
          </p>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {photos.length > 1 && (
            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="flex sm:hidden"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.25)',
                color: 'white',
                cursor: 'pointer',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronLeft size={18} />
            </button>
          )}
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'rgba(255,255,255,0.75)', letterSpacing: '0.08em' }}>
            {current + 1} / {photos.length}
          </span>
          {photos.length > 1 && (
            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="flex sm:hidden"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.25)',
                color: 'white',
                cursor: 'pointer',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>

      {photos.length > 1 && (
        <button
          type="button"
          onClick={next}
          aria-label="Next photo"
          className="hidden sm:flex"
          style={{
            position: 'absolute',
            right: '20px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            background: 'rgba(0,0,0,0.68)',
            border: '1px solid rgba(255,255,255,0.28)',
            color: 'white',
            cursor: 'pointer',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChevronRight size={22} />
        </button>
      )}
    </div>
  );
};

interface ReviewListProps {
  reviews: Review[];
  accounts?: Trek['accounts'];
  setReviews: Dispatch<SetStateAction<Review[]>>;
  onNotify?: (toast: ToastState) => void;
}

const ReviewList = ({ reviews, accounts = [], setReviews, onNotify }: ReviewListProps) => {
  const { user } = useAuthContext();
  const [reportStatus, setReportStatus] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{ photos: string[]; index: number } | null>(null);

  const notify = (message: string, variant: 'success' | 'error') => {
    if (onNotify) onNotify({ show: true, message, variant });
  };

  const handleReport = async (reviewId: string) => {
    if (!user) {
      notify('Sign in to report reviews.', 'error');
      return;
    }
    try {
      await apiFetch(`/api/reviews/${reviewId}/report`, { method: 'PATCH', token: user.token });
      setReportStatus((prev) => ({ ...prev, [reviewId]: true }));
      notify('Review flagged for moderation.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Report failed.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!user || !window.confirm('Delete this review?')) return;
    try {
      await apiFetch(`/api/reviews/${id}`, { method: 'DELETE', token: user.token });
      setReviews((prev) => prev.filter((r) => r._id !== id));
      notify('Review deleted.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Delete failed.', 'error');
    }
  };

  if (reviews.length === 0 && accounts.length === 0) {
    return (
      <div className="ss-empty-box" style={{ padding: '28px' }}>
        <Star size={26} style={{ margin: '0 auto 8px', color: 'var(--border-primary)' }} />
        <p style={{ fontSize: '13px', color: 'var(--text-faint)', fontStyle: 'italic' }}>No reviews yet. Be the first to share a trail report!</p>
      </div>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {reviews.map((review) => {
          const currentUserId = user?.id || user?._id;
          const isOwner = Boolean(currentUserId && currentUserId === review.userId);
          const isAdmin = user?.role === 'admin';
          const isFlagged = review.isReported || Boolean(reportStatus[review._id]);
          const initials = review.userName?.substring(0, 2)?.toUpperCase() || 'TR';
          const hasPhotos = (review.photos?.length || 0) > 0;

          return (
            <article key={review._id} className="ss-card" style={{ padding: '18px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="review-avatar">{initials}</div>
                  <div>
                    <p style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', marginBottom: '3px' }}>
                      {review.userName || 'Trekker'}
                    </p>
                    <div style={{ display: 'flex', gap: '2px' }} aria-label={`Rated ${review.rating} out of 5`}>
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          size={11}
                          fill={i < review.rating ? 'var(--accent-amber)' : 'none'}
                          style={{ color: i < review.rating ? 'var(--accent-amber)' : 'var(--border-primary)' }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                  {hasPhotos && (
                    <button
                      type="button"
                      onClick={() => setLightbox({ photos: review.photos, index: 0 })}
                      className="ss-pill-green"
                      style={{ border: 'none', cursor: 'pointer' }}
                    >
                      <ImageIcon size={12} /> {review.photos.length}
                    </button>
                  )}

                  {!isOwner && user && (
                    <button
                      type="button"
                      onClick={() => handleReport(review._id)}
                      disabled={isFlagged}
                      title={isFlagged ? 'Reported' : 'Report review'}
                      aria-label={isFlagged ? 'Review reported' : 'Report review'}
                      style={{
                        padding: '6px',
                        borderRadius: '8px',
                        background: isFlagged ? 'var(--accent-green-bg)' : 'transparent',
                        border: 'none',
                        cursor: isFlagged ? 'default' : 'pointer',
                        color: isFlagged ? 'var(--accent-green)' : 'var(--text-faint)',
                        display: 'flex',
                      }}
                    >
                      {isFlagged ? <CheckCircle size={14} /> : <Flag size={14} />}
                    </button>
                  )}

                  {(isOwner || (isAdmin && isFlagged)) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(review._id)}
                      title="Delete review"
                      aria-label="Delete review"
                      className="ss-btn-danger-icon"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {review.comment && (
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  {review.comment}
                </p>
              )}

              {hasPhotos && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
                  {review.photos.map((photo, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setLightbox({ photos: review.photos, index: i })}
                      style={{ padding: 0, border: '1px solid var(--border-light)', borderRadius: '9px', cursor: 'pointer', overflow: 'hidden', flexShrink: 0, background: 'none' }}
                    >
                      <img src={photo} alt={`Review photo ${i + 1}`} style={{ width: '68px', height: '68px', objectFit: 'cover', display: 'block' }} />
                    </button>
                  ))}
                </div>
              )}

              <p style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-faint)', marginTop: '10px' }}>
                {new Date(review.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </article>
          );
        })}

        {accounts.map((acc, idx) => {
          const host = acc.sourceName || (() => {
            try { return new URL(acc.url).hostname.replace(/^www\./, ''); } catch { return 'Source'; }
          })();
          return (
            <article key={`${acc.url}-${idx}`} className="ss-card sourced-review-card">
              <p className="sourced-review-body">{acc.summary}</p>
              <div className="sourced-review-footer">
                <span className="sourced-review-tag">Trail report summary</span>
                <a
                  href={acc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sourced-review-link"
                >
                  {host} <ExternalLink size={11} />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          startIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  );
};

export default ReviewList;
