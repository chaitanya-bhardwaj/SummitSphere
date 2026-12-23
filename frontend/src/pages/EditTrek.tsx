import { FALLBACK_TREK_IMAGE } from '../lib/trekImages';
import { useEffect, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ChevronDown, ChevronLeft, Image as ImageIcon, Save } from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';
import { invalidateCatalogue } from '../hooks/useCatalogue';
import PageLoader from '../components/PageLoader';
import { apiFetch, ApiError } from '../lib/api';
import { compressImageFile } from '../lib/imageCompress';
import type { Difficulty, Trek } from '../types';

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '12px 16px',
  background: 'var(--bg-input)',
  border: '2px solid var(--border-primary)',
  borderRadius: '12px',
  fontFamily: 'Syne, sans-serif',
  fontWeight: 500,
  fontSize: '14px',
  color: 'var(--text-primary)',
  transition: 'border-color 0.2s',
};

const EditTrek = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, authReady } = useAuthContext();

  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    difficulty: Difficulty;
    duration: string;
    maxAltitude: string;
    state: string;
  }>({
    name: '',
    description: '',
    difficulty: 'Moderate',
    duration: '',
    maxAltitude: '',
    state: '',
  });
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [currentImageUrl, setCurrentImageUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Edit Trek — SummitSphere';
  }, []);

  useEffect(() => {
    if (!image) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  useEffect(() => {
    if (!authReady || !id) return;
    const fetchTrek = async () => {
      try {
        const trek = await apiFetch<Trek>(`/api/treks/${id}`, { token: user?.token });
        const ownerId = typeof trek.user_id === 'string' ? trek.user_id : trek.user_id?._id;
        const canEdit = user && (ownerId === user.id || user.role === 'admin');
        if (!canEdit) {
          navigate(`/trek/${id}`, { replace: true });
          return;
        }
        setFormData({
          name: trek.name,
          description: trek.description || '',
          difficulty: trek.difficulty,
          duration: String(trek.duration),
          maxAltitude: String(trek.maxAltitude ?? ''),
          state: trek.state,
        });
        setCurrentImageUrl(trek.imageUrl || '');
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Trek not found.');
      } finally {
        setLoading(false);
      }
    };
    fetchTrek();
  }, [id, user, authReady, navigate]);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !id) return;
    setUpdating(true);
    setError(null);
    const data = new FormData();
    data.append('name', formData.name);
    data.append('state', formData.state);
    data.append('difficulty', formData.difficulty);
    data.append('duration', formData.duration);
    data.append('maxAltitude', formData.maxAltitude);
    data.append('description', formData.description);
    if (image) data.append('image', await compressImageFile(image, 1600, 0.86));
    try {
      await apiFetch(`/api/treks/${id}`, { method: 'PATCH', token: user.token, body: data });
      invalidateCatalogue();
      navigate(`/trek/${id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed.');
      setUpdating(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div style={{ minHeight: 'var(--page-height)', background: 'var(--bg-primary)', padding: 'clamp(24px, 4vw, 40px) var(--gutter) 48px', transition: 'background 0.3s ease' }}>
      <div style={{ maxWidth: '780px', margin: '0 auto' }}>
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(`/trek/${id}`))}
          style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '24px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '12px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)' }}
        >
          <ChevronLeft size={16} /> Discard Changes
        </button>

        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '20px', padding: 'clamp(16px, 4vw, 32px)', boxShadow: 'var(--shadow-md)' }}>
          <div style={{ marginBottom: '28px' }}>
            <h1 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '32px', color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: '4px' }}>
              Edit Trek
            </h1>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Update trek information
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '10px' }}>Cover Photo</p>
              <label
                style={{ position: 'relative', height: '240px', borderRadius: '14px', overflow: 'hidden', border: '2px solid var(--border-primary)', cursor: 'pointer', display: 'block' }}
              >
                <img src={imagePreview || currentImageUrl || FALLBACK_TREK_IMAGE} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="Trek preview" />
                <span
                  style={{
                    position: 'absolute',
                    right: '12px',
                    bottom: '12px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    background: 'rgba(13, 19, 16, 0.78)',
                    backdropFilter: 'blur(8px)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                  }}
                >
                  <ImageIcon size={14} /> Replace Photo
                </span>
                <input type="file" style={{ display: 'none' }} onChange={(e) => setImage(e.target.files?.[0] || null)} accept="image/jpeg,image/png,image/webp" />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))', gap: '14px' }}>
              {[
                { label: 'Trek Name', name: 'name' as const, type: 'text' },
                { label: 'State / Region', name: 'state' as const, type: 'text' },
              ].map((f) => (
                <div key={f.name} style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>{f.label}</label>
                  <input name={f.name} type={f.type} value={formData[f.name]} onChange={handleChange} required style={inputStyle} />
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 126px), 1fr))', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Difficulty</label>
                <div style={{ position: 'relative' }}>
                  <select name="difficulty" value={formData.difficulty} onChange={handleChange} style={{ ...inputStyle, appearance: 'none', paddingRight: '34px', cursor: 'pointer' }}>
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Hard">Hard</option>
                  </select>
                  <ChevronDown size={15} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Duration (days)</label>
                <input name="duration" type="number" min={1} max={60} value={formData.duration} onChange={handleChange} required style={inputStyle} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Elevation (ft)</label>
                <input name="maxAltitude" type="number" min={0} max={30000} value={formData.maxAltitude} onChange={handleChange} required style={inputStyle} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Description</label>
              <textarea name="description" value={formData.description} onChange={handleChange} rows={5} required style={{ ...inputStyle, resize: 'none', lineHeight: 1.7 }} />
            </div>

            {error && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'var(--accent-rose-bg)', borderRadius: '10px', fontSize: '12px', color: 'var(--accent-rose)', fontWeight: 600 }}>
                <AlertCircle size={14} /> {error}
              </div>
            )}

            <button
              disabled={updating}
              type="submit"
              style={{ width: '100%', padding: '14px', background: 'var(--accent-green)', color: 'var(--accent-green-fg)', border: 'none', borderRadius: '12px', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '13px', letterSpacing: '0.1em', textTransform: 'uppercase', cursor: updating ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', opacity: updating ? 0.7 : 1, boxShadow: 'var(--shadow-accent)' }}
            >
              <Save size={16} />
              {updating ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditTrek;
