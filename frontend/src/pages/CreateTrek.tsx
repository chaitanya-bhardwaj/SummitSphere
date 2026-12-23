import { useMemo, useState, useEffect, type CSSProperties, type FormEvent, type InputHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, Marker, Polyline, TileLayer, useMapEvents } from 'react-leaflet';
import L, { type LatLngTuple } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronDown, ChevronRight, Globe, Trash2, ImagePlus, Check, AlertCircle, Mountain } from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';
import { invalidateCatalogue } from '../hooks/useCatalogue';
import { apiFetch, ApiError } from '../lib/api';
import { compressImageFile } from '../lib/imageCompress';
import type { Difficulty } from '../types';

import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({ iconUrl: markerIcon, shadowUrl: markerShadow, iconSize: [25, 41], iconAnchor: [12, 41] });
L.Marker.prototype.options.icon = DefaultIcon;

interface DraftWaypoint {
  day: number;
  title: string;
  /** Stored as Leaflet [lat, lng] in UI state, converted to GeoJSON [lng, lat] on submit */
  latLng: LatLngTuple;
}

const MapEvents = ({ onPointAdded, points }: { onPointAdded: (coords: LatLngTuple) => void; points: LatLngTuple[] }) => {
  useMapEvents({
    click(e) {
      onPointAdded([e.latlng.lat, e.latlng.lng]);
    },
  });
  return (
    <>
      {points.map((coord, idx) => (
        <Marker key={idx} position={coord} />
      ))}
      {points.length > 1 && <Polyline positions={points} pathOptions={{ color: '#2d6a4f', weight: 3, dashArray: '8, 8' }} />}
    </>
  );
};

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

const InputField = ({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
    <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
      {label}
    </label>
    <input
      {...props}
      style={inputStyle}
      onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-green)'; }}
      onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
    />
  </div>
);

const CreateTrek = () => {
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    state: string;
    difficulty: Difficulty;
    duration: string;
    maxAltitude: string;
    description: string;
  }>({
    name: '',
    state: '',
    difficulty: 'Moderate',
    duration: '',
    maxAltitude: '',
    description: '',
  });
  const [image, setImage] = useState<File | null>(null);
  const [waypoints, setWaypoints] = useState<DraftWaypoint[]>([]);

  useEffect(() => {
    document.title = 'Add New Trek — SummitSphere';
  }, []);

  const points = useMemo(() => waypoints.map((w) => w.latLng), [waypoints]);

  const handlePointAdded = (coords: LatLngTuple) => {
    setWaypoints((curr) => [...curr, { day: curr.length + 1, title: `Day ${curr.length + 1} Camp`, latLng: coords }]);
  };

  const removePoint = (index: number) => {
    setWaypoints((curr) => curr.filter((_, i) => i !== index).map((item, i) => ({ ...item, day: i + 1 })));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Login required.');
      return;
    }
    if (waypoints.length === 0) {
      setError('Plot at least one point on the map.');
      return;
    }
    if (!image) {
      setError('Trek photo required.');
      return;
    }

    setLoading(true);
    setError(null);

    // Convert Leaflet [lat, lng] to GeoJSON [lng, lat] for both itinerary and geometry
    const geoJsonItinerary = waypoints.map((w) => ({
      day: w.day,
      title: w.title,
      coordinates: [w.latLng[1], w.latLng[0]],
    }));
    const [firstLat, firstLng] = waypoints[0].latLng;

    const data = new FormData();
    data.append('name', formData.name);
    data.append('state', formData.state);
    data.append('difficulty', formData.difficulty);
    data.append('duration', formData.duration);
    data.append('maxAltitude', formData.maxAltitude);
    data.append('description', formData.description);
    data.append('image', await compressImageFile(image, 1600, 0.86));
    data.append('itinerary', JSON.stringify(geoJsonItinerary));
    data.append('geometry', JSON.stringify({ type: 'Point', coordinates: [firstLng, firstLat] }));

    try {
      await apiFetch('/api/treks', { method: 'POST', token: user.token, body: data });
      invalidateCatalogue();
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Submission failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: 'var(--page-height)', background: 'var(--bg-primary)', padding: 'clamp(24px, 4vw, 40px) var(--gutter) 48px', transition: 'background 0.3s ease' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        <div style={{ marginBottom: '32px' }}>
          <h1 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: 'clamp(28px, 5vw, 42px)', color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: '6px' }}>
            Add New Trek
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
            Fill in the details and plot your route on the map
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '28px' }} className="create-grid">
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '20px', padding: 'clamp(16px, 4vw, 28px)', boxShadow: 'var(--shadow-sm)', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))', gap: '14px' }}>
              <InputField label="Trek Name" placeholder="e.g. Kedarkantha" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
              <InputField label="State / Region" placeholder="e.g. Uttarakhand" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} required />
            </div>

            <div className="create-specs-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Difficulty</label>
                <div style={{ position: 'relative' }}>
                  <select
                    value={formData.difficulty}
                    onChange={(e) => setFormData({ ...formData, difficulty: e.target.value as Difficulty })}
                    style={{ ...inputStyle, appearance: 'none', paddingRight: '34px', cursor: 'pointer' }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-green)'; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Hard">Hard</option>
                  </select>
                  <ChevronDown size={15} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                </div>
              </div>
              <InputField label="Days" type="number" min={1} max={60} placeholder="6" value={formData.duration} onChange={(e) => setFormData({ ...formData, duration: e.target.value })} required />
              <InputField label="Altitude (ft)" type="number" min={0} max={30000} placeholder="12500" value={formData.maxAltitude} onChange={(e) => setFormData({ ...formData, maxAltitude: e.target.value })} required />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 18px', border: `2px dashed ${image ? 'var(--accent-green)' : 'var(--border-primary)'}`, borderRadius: '14px', cursor: 'pointer', background: image ? 'var(--accent-green-bg)' : 'var(--bg-input)', transition: 'all 0.2s' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: image ? 'var(--accent-green)' : 'var(--bg-card)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {image ? <Check size={17} color="var(--accent-green-fg)" /> : <ImagePlus size={17} style={{ color: 'var(--text-faint)' }} />}
              </div>
              <div>
                <p style={{ fontSize: '13px', fontWeight: 600, color: image ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                  {image ? image.name.substring(0, 30) : 'Upload Cover Photo'}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--text-faint)', marginTop: '1px' }}>JPG, PNG, or WebP (max 5 MB)</p>
              </div>
              <input type="file" style={{ display: 'none' }} accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files?.[0] || null)} />
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Description</label>
              <textarea
                placeholder="Describe the trail experience, views, terrain..."
                rows={4}
                minLength={10}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
                style={{ ...inputStyle, resize: 'none', lineHeight: 1.7 }}
                onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-green)'; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                <Globe size={15} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                <h4 style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Route Waypoints</h4>
                <span style={{ fontSize: '11px', color: 'var(--text-faint)' }}>Tap or click the map to add</span>
              </div>
              <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {waypoints.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', border: '2px dashed var(--border-primary)', borderRadius: '12px' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-faint)', fontStyle: 'italic' }}>No waypoints yet. Plot points on the map.</p>
                  </div>
                ) : (
                  waypoints.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--bg-input)', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '10px 14px' }}>
                      <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--accent-green-bg)', color: 'var(--accent-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '11px', flexShrink: 0 }}>
                        D{item.day}
                      </span>
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const value = e.target.value;
                          setWaypoints((curr) => curr.map((w, i) => (i === idx ? { ...w, title: value } : w)));
                        }}
                        style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', fontFamily: 'Syne, sans-serif', fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}
                      />
                      <button
                        type="button"
                        onClick={() => removePoint(idx)}
                        aria-label={`Remove day ${item.day}`}
                        style={{ padding: '5px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-rose)', display: 'flex', borderRadius: '6px' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {error && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'var(--accent-rose-bg)', borderRadius: '10px', fontSize: '12px', color: 'var(--accent-rose)', fontWeight: 600 }}>
                <AlertCircle size={14} /> {error}
              </div>
            )}

            <button
              disabled={loading}
              type="submit"
              style={{ width: '100%', padding: '14px', background: 'var(--accent-green)', color: 'var(--accent-green-fg)', border: 'none', borderRadius: '12px', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '13px', letterSpacing: '0.1em', textTransform: 'uppercase', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', opacity: loading ? 0.7 : 1, boxShadow: 'var(--shadow-accent)' }}
            >
              {loading ? 'Publishing...' : <><Mountain size={16} /> Publish Trek <ChevronRight size={16} /></>}
            </button>
          </div>

          <div className="catalog-map-topo create-map-panel" style={{ borderRadius: '20px', overflow: 'hidden', border: '1px solid var(--border-light)', boxShadow: 'var(--shadow-md)', background: 'var(--bg-secondary)', position: 'relative' }}>
            <div className="shimmer" style={{ position: 'absolute', inset: 0, zIndex: 0 }} />
            <MapContainer center={[30.12, 78.56]} zoom={8} zoomSnap={0.5} scrollWheelZoom={false} style={{ height: '100%', width: '100%', position: 'relative', zIndex: 1 }}>
              <TileLayer
                attribution='Tiles &copy; Esri &mdash; Esri, Garmin, USGS, OpenStreetMap contributors'
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
                maxZoom={17}
              />
              <MapEvents onPointAdded={handlePointAdded} points={points} />
            </MapContainer>
          </div>
        </form>
      </div>

      <style>{`
        .create-specs-grid { display: grid; grid-template-columns: 1fr; gap: 14px; }
        .create-map-panel { height: 340px; }
        @media (min-width: 520px) {
          .create-specs-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @media (min-width: 1024px) {
          .create-grid { grid-template-columns: repeat(2, minmax(0,1fr)) !important; }
          .create-map-panel { position: sticky !important; top: 88px; height: clamp(460px, 65vh, 660px); }
        }
      `}</style>
    </div>
  );
};

export default CreateTrek;
