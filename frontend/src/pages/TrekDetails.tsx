import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  AlertTriangle, Bookmark, BookmarkCheck, Calendar, Check, ChevronLeft, Clock, CloudSun,
  Download, Edit, Gauge, Images, MapPin, Mountain, Share2, Trash2, WifiOff,
} from 'lucide-react';
import ReviewForm from '../components/ReviewForm';
import ReviewList, { PhotoLightbox } from '../components/ReviewList';
import WeatherWidget from '../components/WeatherWidget';
import TrekPDF from '../components/TrekPDF';
import TrekCard from '../components/TrekCard';
import Elevation from '../components/Elevation';
import Footer from '../components/Footer';
import { planningRows } from '../lib/trekGuide';
import { useAuthContext } from '../hooks/useAuthContext';
import { invalidateCatalogue, useCatalogue } from '../hooks/useCatalogue';
import { apiFetch, ApiError } from '../lib/api';
import { similar } from '../lib/discovery';
import { getOfflineTrek, isTrekOffline, removeTrekOffline, saveTrekOffline } from '../lib/offline';
import { FALLBACK_TREK_IMAGE, getTrekImage } from '../lib/trekImages';
import type { Bookmark as BookmarkType, Review, ToastState, Trek } from '../types';

const TrekMap = lazy(() => import('../components/TrekMap'));

const StatCell = ({ icon, label, value, divider }: { icon: ReactNode; label: string; value: string; divider?: boolean }) => (
  <div
    style={{
      padding: '16px clamp(6px, 1.5vw, 20px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'flex-start',
      textAlign: 'center',
      overflowWrap: 'normal',
      borderLeft: divider ? '1px solid var(--border-light)' : 'none',
    }}
  >
    <div
      style={{
        width: '32px',
        height: '32px',
        borderRadius: '10px',
        background: 'var(--accent-green-bg)',
        color: 'var(--accent-green)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '9px',
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <p style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px', whiteSpace: 'nowrap' }}>{label}</p>
    <p style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: 'clamp(14px, 4.1vw, 22px)', color: 'var(--text-primary)', lineHeight: 1.15, whiteSpace: 'nowrap' }}>{value}</p>
  </div>
);

const DetailRow = ({ label, value, last }: { label: string; value: string; last?: boolean }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '9px 0', borderBottom: last ? 'none' : '1px solid var(--border-light)' }}>
    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>{label}</span>
    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'right', maxWidth: '62%' }}>{value}</span>
  </div>
);

const actionBtnStyle = (variant: 'ghost' | 'danger'): CSSProperties => ({
  flex: 1,
  minWidth: '110px',
  padding: '10px',
  cursor: 'pointer',
  fontFamily: 'Syne, sans-serif',
  fontWeight: 700,
  fontSize: '11px',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  borderRadius: '10px',
  transition: 'all 0.2s',
  ...(variant === 'ghost'
    ? { background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }
    : { background: 'var(--accent-rose-bg)', color: 'var(--accent-rose)', border: '1px solid color-mix(in srgb, var(--accent-rose) 30%, transparent)' }),
});

const TrekDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { treks: allTreks } = useCatalogue();

  const [trek, setTrek] = useState<Trek | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' });

  useEffect(() => {
    window.scrollTo(0, 0);
    return () => {
      document.title = 'SummitSphere';
    };
  }, [id]);

  useEffect(() => {
    if (!toast.show) return;
    const t = setTimeout(() => setToast((p) => ({ ...p, show: false })), 3000);
    return () => clearTimeout(t);
  }, [toast.show]);

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setFromOfflineCache(false);
    try {
      const [trekData, reviewData, bookmarkData] = await Promise.all([
        apiFetch<Trek>(`/api/treks/${id}`, { token: user?.token }),
        apiFetch<Review[]>(`/api/reviews/trek/${id}`).catch(() => []),
        user ? apiFetch<BookmarkType[]>('/api/bookmarks', { token: user.token }).catch(() => []) : Promise.resolve<BookmarkType[]>([]),
      ]);
      setTrek(trekData);
      setReviews(reviewData);
      setSavedOffline(isTrekOffline(trekData._id));
      document.title = `${trekData.name} — SummitSphere`;
      if (user) {
        setIsBookmarked(bookmarkData.some((b) => b.trekId?._id === trekData._id));
      }
    } catch (err) {
      const cached = getOfflineTrek(id);
      if (cached) {
        setTrek(cached.trek);
        setReviews([]);
        setSavedOffline(true);
        setFromOfflineCache(true);
        document.title = `${cached.trek.name} (Offline) — SummitSphere`;
      } else {
        setError(err instanceof ApiError ? err.message : 'Trek not found.');
      }
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const ownerId = trek ? (typeof trek.user_id === 'string' ? trek.user_id : trek.user_id?._id) : undefined;
  const canManage = Boolean(user && (ownerId === user.id || user.role === 'admin'));

  const galleryPhotos = useMemo(() => {
    if (!trek) return [];
    const list: { src: string; caption: string }[] = [
      {
        src: getTrekImage(trek.name, trek.imageUrl),
        caption: trek.photo ? `${trek.name} — photo by ${trek.photo.author} (${trek.photo.license})` : trek.name,
      },
    ];
    for (const item of trek.gallery || []) {
      list.push({
        src: item.src,
        caption: item.author ? `${trek.name} — photo by ${item.author} (${item.license})` : trek.name,
      });
    }
    return list;
  }, [trek]);

  const similarTreks = useMemo(() => {
    if (!trek || !allTreks.length) return [];
    return similar(trek, allTreks);
  }, [trek, allTreks]);

  const handleBookmark = async () => {
    if (!user || !trek) {
      setToast({ show: true, message: 'Sign in to save treks!', variant: 'error' });
      return;
    }
    try {
      if (isBookmarked) {
        await apiFetch(`/api/bookmarks/${trek._id}`, { method: 'DELETE', token: user.token });
        setIsBookmarked(false);
        setToast({ show: true, message: 'Removed from saved.', variant: 'success' });
      } else {
        await apiFetch('/api/bookmarks', { method: 'POST', token: user.token, body: { trekId: trek._id } });
        setIsBookmarked(true);
        setToast({ show: true, message: 'Trek saved!', variant: 'success' });
      }
    } catch {
      setToast({ show: true, message: 'Action failed.', variant: 'error' });
    }
  };

  const handleOfflineToggle = () => {
    if (!trek) return;
    if (savedOffline) {
      removeTrekOffline(trek._id);
      setSavedOffline(false);
      setToast({ show: true, message: 'Removed from offline storage.', variant: 'success' });
    } else {
      const ok = saveTrekOffline(trek);
      if (ok) {
        setSavedOffline(true);
        setToast({ show: true, message: 'Saved for offline reading on this device.', variant: 'success' });
      } else {
        setToast({ show: true, message: 'Device storage is full.', variant: 'error' });
      }
    }
  };

  const handleDelete = async () => {
    if (!user || !trek || !window.confirm('Delete this trek permanently?')) return;
    try {
      await apiFetch(`/api/treks/${trek._id}`, { method: 'DELETE', token: user.token });
      invalidateCatalogue();
      navigate('/');
    } catch (err) {
      setToast({ show: true, message: err instanceof ApiError ? err.message : 'Delete failed.', variant: 'error' });
    }
  };

  const handleShare = () => {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: trek?.name, text: `Check out ${trek?.name} on SummitSphere`, url }).catch(() => {});
    } else {
      navigator.clipboard
        .writeText(url)
        .then(() => setToast({ show: true, message: 'Link copied!', variant: 'success' }))
        .catch(() => setToast({ show: true, message: 'Could not copy link.', variant: 'error' }));
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: 'var(--page-height)', background: 'var(--bg-primary)', transition: 'background 0.3s ease' }}>
        <div className="shimmer" style={{ height: 'clamp(340px, 58vh, 560px)', width: '100%' }} />
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px' }}>
          <div style={{ display: 'grid', gap: '32px' }} className="trek-detail-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="shimmer" style={{ height: '28px', borderRadius: '8px', width: '60%' }} />
              <div className="shimmer" style={{ height: '16px', borderRadius: '8px', width: '100%' }} />
              <div className="shimmer" style={{ height: '16px', borderRadius: '8px', width: '90%' }} />
              <div className="shimmer" style={{ height: '200px', borderRadius: '14px', marginTop: '8px' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="shimmer" style={{ height: '180px', borderRadius: '14px' }} />
              <div className="shimmer" style={{ height: '120px', borderRadius: '14px' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !trek) {
    return (
      <div style={{ minHeight: 'var(--page-height)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', padding: '24px', textAlign: 'center' }}>
        <AlertTriangle size={52} style={{ color: 'var(--accent-rose)', marginBottom: '18px' }} />
        <h2 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '26px', color: 'var(--text-primary)', marginBottom: '16px' }}>
          {error || 'Trek not found.'}
        </h2>
        <button type="button" onClick={() => navigate('/')} className="ss-btn-primary">
          Back to Home
        </button>
      </div>
    );
  }

  const guide = trek.guide;
  const totalReviewEntries = reviews.length + (trek.accounts?.length || 0);
  const elevationMetres = guide?.highPointM || (trek.maxAltitude ? Math.round(trek.maxAltitude * 0.3048) : null);
  const elevationLabel = guide?.highPointM ? 'High Point' : 'Elevation';
  const elevationDisplay = elevationMetres ? `${elevationMetres.toLocaleString('en-IN')} m` : '—';
  const glanceRows: [string, string][] = [
    ...(trek.state ? [['State', trek.state] as [string, string]] : []),
    ...(trek.startPoint ? [[trek.startPoint === trek.endPoint ? 'Start & finish' : 'Start', trek.startPoint] as [string, string]] : []),
    ...(trek.endPoint && trek.startPoint !== trek.endPoint ? [['Finish', trek.endPoint] as [string, string]] : []),
  ];

  return (
    <div style={{ minHeight: 'var(--page-height)', background: 'var(--bg-primary)', transition: 'background 0.3s ease' }}>
      {toast.show && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: '80px',
            right: '20px',
            zIndex: 3000,
            padding: '11px 18px',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-lg)',
            fontWeight: 700,
            fontSize: '12px',
            letterSpacing: '0.06em',
            background: toast.variant === 'error' ? 'var(--accent-rose-bg)' : 'var(--accent-green-bg)',
            color: toast.variant === 'error' ? 'var(--accent-rose)' : 'var(--accent-green)',
            border: `1px solid ${toast.variant === 'error' ? 'var(--accent-rose)' : 'var(--accent-green)'}`,
          }}
        >
          {toast.message}
        </div>
      )}

      <div style={{ position: 'relative', height: 'clamp(340px, 58vh, 560px)', overflow: 'hidden', background: 'var(--bg-secondary)' }}>
        <img
          src={getTrekImage(trek.name, trek.imageUrl)}
          srcSet={trek.thumb && trek.imageUrl && trek.thumb !== trek.imageUrl && trek.imageUrl.startsWith('/treks/') ? `${trek.thumb} 960w, ${trek.imageUrl} 1920w` : undefined}
          sizes="100vw"
          alt={trek.name}
          fetchPriority="high"
          decoding="async"
          style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }}
          onError={(e) => { e.currentTarget.srcset = ''; e.currentTarget.src = FALLBACK_TREK_IMAGE; }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(13,19,16,0.84) 0%, rgba(13,19,16,0.34) 48%, rgba(13,19,16,0.12) 100%)' }} />
        <div style={{ position: 'absolute', top: '18px', left: '18px', right: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => navigate(-1)}
            style={{ height: '38px', display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'white', background: 'rgba(13,19,16,0.52)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.22)', borderRadius: '10px', padding: '0 13px', cursor: 'pointer', fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em' }}
          >
            <ChevronLeft size={15} /> Back
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handleOfflineToggle}
              title={savedOffline ? 'Saved for offline use' : 'Save guide for offline reading'}
              aria-label={savedOffline ? 'Remove offline copy' : 'Save for offline reading'}
              style={{ height: '38px', minWidth: '38px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '0 10px', borderRadius: '10px', border: `1px solid ${savedOffline ? 'var(--accent-green)' : 'rgba(255,255,255,0.28)'}`, background: savedOffline ? 'var(--accent-green)' : 'rgba(13,19,16,0.52)', backdropFilter: 'blur(8px)', cursor: 'pointer', color: savedOffline ? 'var(--accent-green-fg)' : 'white', fontSize: '11px', fontWeight: 700 }}
            >
              {savedOffline ? <Check size={16} /> : <Download size={16} />}
              <span className="hidden sm:inline">{savedOffline ? 'Offline Ready' : 'Save Offline'}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              title="Share this trek"
              aria-label="Share this trek"
              style={{ height: '38px', width: '38px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(13,19,16,0.52)', backdropFilter: 'blur(8px)', cursor: 'pointer', color: 'white', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Share2 size={17} />
            </button>
            <button
              type="button"
              onClick={handleBookmark}
              title={isBookmarked ? 'Remove bookmark' : 'Save trek'}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Save trek'}
              style={{ height: '38px', width: '38px', borderRadius: '10px', border: `1px solid ${isBookmarked ? 'var(--accent-green)' : 'rgba(255,255,255,0.28)'}`, background: isBookmarked ? 'var(--accent-green)' : 'rgba(13,19,16,0.52)', backdropFilter: 'blur(8px)', cursor: 'pointer', color: isBookmarked ? 'var(--accent-green-fg)' : 'white', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {isBookmarked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
            </button>
          </div>
        </div>
        <div style={{ position: 'absolute', bottom: '28px', left: '24px', right: '24px', maxWidth: '1280px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'rgba(255,255,255,0.92)', fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              <span className={`diff-dot diff-dot-${trek.difficulty.toLowerCase()}`} aria-hidden="true" />
              {trek.difficulty}
            </span>
            <span style={{ color: 'rgba(255,255,255,0.45)' }} aria-hidden="true">·</span>
            <span style={{ color: 'rgba(255,255,255,0.88)', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={12} /> {trek.state}
            </span>
          </div>
          <h1 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: 'clamp(34px, 7vw, 70px)', color: 'white', lineHeight: 0.95, letterSpacing: '-0.04em', textShadow: '0 4px 20px rgba(0,0,0,0.35)' }}>
            {trek.name}
          </h1>
        </div>
      </div>

      <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '28px var(--gutter) 56px' }}>
        {fromOfflineCache && (
          <div className="ss-notice-banner" style={{ marginBottom: '20px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <WifiOff size={15} /> Viewing offline saved guide. Live weather and community comments require an internet connection.
            </span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '28px' }} className="trek-detail-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {canManage && (
              <div style={{ display: 'flex', gap: '10px', padding: '14px', background: 'var(--bg-secondary)', borderRadius: '14px', border: '1px solid var(--border-light)', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => navigate(`/edit-trek/${trek._id}`)} style={actionBtnStyle('ghost')}>
                  <Edit size={13} /> Edit Trek
                </button>
                <button type="button" onClick={handleDelete} style={actionBtnStyle('danger')}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            )}

            <div
              className="ss-card"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                overflow: 'hidden',
                border: '1px solid var(--accent-green)',
              }}
            >
              <StatCell icon={<Gauge size={17} />} label="Difficulty" value={trek.difficulty} />
              <StatCell icon={<Clock size={17} />} label="Duration" value={`${trek.duration} ${trek.duration === 1 ? 'day' : 'days'}`} divider />
              <StatCell icon={<Mountain size={17} />} label={elevationLabel} value={elevationDisplay} divider />
            </div>

            <div style={{ padding: '2px 0 20px', borderBottom: '1px solid var(--border-light)' }}>
              <p style={{ color: 'var(--text-primary)', lineHeight: 1.65, fontSize: 'clamp(16px, 2vw, 18px)', fontWeight: 500, maxWidth: '62ch' }}>
                {trek.description}
              </p>
            </div>

            {galleryPhotos.length > 1 && (
              <section aria-label="Trail photo gallery">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '20px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Images size={18} style={{ color: 'var(--accent-green)' }} /> Trail Photos
                  </h3>
                  <span className="ss-muted-note">{galleryPhotos.length} photos</span>
                </div>
                <div className="trek-gallery-grid">
                  {galleryPhotos.map((photo, idx) => (
                    <button
                      key={photo.src}
                      type="button"
                      className="trek-gallery-tile"
                      onClick={() => setLightboxIdx(idx)}
                      aria-label={`View photo ${idx + 1} of ${trek.name}`}
                    >
                      <img src={photo.src} alt={`${trek.name} view ${idx + 1}`} width={400} height={300} loading="lazy" decoding="async" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {guide && (
              <section className="trek-plan">
                <h3>Plan your visit</h3>
                <dl>
                  {planningRows(guide).map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
                <h3>{guide.days.length === 1 ? 'Trail route' : 'Suggested itinerary'}</h3>
                {guide.days.length === 1 ? (
                  <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>{guide.days[0]}</p>
                ) : (
                  <ol style={{ marginBottom: '12px' }}>
                    {guide.days.map((day, index) => (
                      <li key={index}>
                        <strong>Day {index + 1}</strong>
                        <span>{day}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

            {trek.sourceUrl && (
              <details className="trek-credits">
                <summary>Sources &amp; credits</summary>
                {guide?.sources.map((url, i) => (
                  <p key={url}><a href={url} target="_blank" rel="noopener noreferrer">Guide {i + 1} · {new URL(url).hostname.replace(/^www\./, '')}</a></p>
                ))}
                <p>
                  <a href={trek.sourceUrl} target="_blank" rel="noopener noreferrer">{trek.name}</a>
                  {trek.coordinateUrl && <> · <a href={trek.coordinateUrl} target="_blank" rel="noopener noreferrer">Location</a></>}
                </p>
                {trek.photo && (
                  <p>
                    <a href={trek.photo.source} target="_blank" rel="noopener noreferrer">{trek.photo.title}</a> by {trek.photo.author} · <a href={trek.photo.licenseUrl || trek.photo.source} target="_blank" rel="noopener noreferrer">{trek.photo.license}</a>
                  </p>
                )}
                {trek.gallery?.map((img) => (
                  <p key={img.src}>
                    <a href={img.source} target="_blank" rel="noopener noreferrer">{img.title}</a> by {img.author} · <a href={img.licenseUrl || img.source} target="_blank" rel="noopener noreferrer">{img.license}</a>
                  </p>
                ))}
                {trek.osmId && <p><a href={`https://www.openstreetmap.org/relation/${trek.osmId}`} target="_blank" rel="noopener noreferrer">{trek.trackName}</a> · <a href="https://hiking.waymarkedtrails.org/" target="_blank" rel="noopener noreferrer">Waymarked Trails</a></p>}
                {trek.wayIds && <p>OpenStreetMap {trek.wayIds.map((way) => <a key={way} href={'https://www.openstreetmap.org/way/' + way} target="_blank" rel="noopener noreferrer"> {way} </a>)}</p>}
                <p><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> · <a href="https://open-meteo.com/en/docs/elevation-api" target="_blank" rel="noopener noreferrer">Copernicus DEM</a></p>
              </details>
            )}

            {!guide && trek.itinerary && trek.itinerary.length > 0 && (
              <div>
                <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '20px', color: 'var(--text-primary)', marginBottom: '14px' }}>Day-by-Day</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {trek.itinerary.map((day, idx) => (
                    <div key={idx} className="ss-card" style={{ display: 'flex', gap: '14px', padding: '15px 18px' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--accent-green-bg)', color: 'var(--accent-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '11px', flexShrink: 0 }}>
                        D{idx + 1}
                      </div>
                      <div>
                        <h4 style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', marginBottom: '3px' }}>
                          {typeof day === 'string' ? `Day ${idx + 1}` : day.title}
                        </h4>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                          {typeof day === 'string' ? day : day.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <section id="reviews" style={{ scrollMarginTop: 'calc(var(--navbar-height) + 16px)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border-light)' }}>
                <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '20px', color: 'var(--text-primary)' }}>
                  Reviews &amp; Trail Reports
                </h3>
                <span className="ss-pill-green">{totalReviewEntries}</span>
              </div>
              <div style={{ marginBottom: '20px' }}>
                <ReviewList reviews={reviews} accounts={trek.accounts} setReviews={setReviews} onNotify={setToast} />
              </div>
              {!fromOfflineCache && <ReviewForm trekId={trek._id} onReviewSuccess={fetchData} />}
            </section>
          </div>

          <aside style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {!fromOfflineCache && trek.geometry?.coordinates?.length === 2 && (
              <div className="ss-card" style={{ padding: '18px', borderColor: 'color-mix(in srgb, var(--accent-green) 38%, var(--border-light))' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '14px' }}>
                  <CloudSun size={15} style={{ color: 'var(--accent-green)' }} />
                  <h4 className="ss-sidebar-heading">Trail weather · 7 days</h4>
                </div>
                <WeatherWidget key={trek._id} lat={trek.geometry.coordinates[1]} lon={trek.geometry.coordinates[0]} />
              </div>
            )}

            <div className="ss-card" style={{ padding: '18px', borderColor: 'color-mix(in srgb, var(--accent-green) 38%, var(--border-light))' }}>
              <h4 className="ss-sidebar-heading" style={{ marginBottom: '14px' }}>
                {trek.trackName || trek.mapLabel || (trek.lines ? 'Route map' : trek.itinerary?.length ? 'Itinerary' : 'Location')}
              </h4>
              <Suspense fallback={<div className="shimmer" style={{ height: 'clamp(320px, 45vh, 480px)', borderRadius: '16px' }} />}>
                <TrekMap
                  key={trek._id}
                  itinerary={trek.itinerary}
                  lines={trek.lines}
                  center={trek.geometry ? [trek.geometry.coordinates[1], trek.geometry.coordinates[0]] : undefined}
                />
              </Suspense>
              {!fromOfflineCache && (
                <Elevation
                  key={trek._id}
                  id={trek._id}
                  lines={trek.lines}
                  itinerary={trek.itinerary}
                  coordinates={trek.geometry?.coordinates}
                />
              )}
            </div>

            {glanceRows.length > 0 && (
              <div className="ss-card" style={{ padding: '18px', borderColor: 'color-mix(in srgb, var(--accent-green) 38%, var(--border-light))' }}>
                <h4 className="ss-sidebar-heading" style={{ marginBottom: '10px' }}>Trailhead &amp; Region</h4>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {glanceRows.map(([label, value], i) => (
                    <DetailRow key={label} label={label} value={value} last={i === glanceRows.length - 1} />
                  ))}
                </div>
              </div>
            )}

            <div className="trek-planner-cta-card">
              <h3>Plan this trek</h3>
              <p>Set dates, split expenses, build a season-aware packing list, and share your itinerary.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                <Link to={`/plan/${trek.slug || trek._id}`} className="ss-btn-primary" style={{ width: '100%', padding: '12px' }}>
                  <Calendar size={14} /> Open Trip Planner →
                </Link>
                <TrekPDF trek={trek} />
              </div>
            </div>
          </aside>
        </div>

        {similarTreks.length > 0 && (
          <section className="similar-treks-section" aria-label="Similar treks">
            <div className="similar-treks-head">
              <div>
                <p className="ss-kicker">Keep Exploring</p>
                <h2>Similar Treks</h2>
              </div>
              <Link to="/finder" className="ss-btn-ghost-sm">Try Trek Finder →</Link>
            </div>
            <div className="trek-grid">
              {similarTreks.map((item) => (
                <TrekCard key={item._id} trek={{ ...item, imageUrl: getTrekImage(item.name, item.imageUrl) }} />
              ))}
            </div>
          </section>
        )}
      </main>

      {lightboxIdx !== null && (
        <PhotoLightbox
          photos={galleryPhotos.map((p) => p.src)}
          captions={galleryPhotos.map((p) => p.caption)}
          startIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}

      <Footer />
    </div>
  );
};

export default TrekDetails;
