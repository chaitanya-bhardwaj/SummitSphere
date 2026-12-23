import { useState, useRef, useEffect, useMemo, type ChangeEvent, type FormEvent } from 'react';
import { useAuthContext } from '../hooks/useAuthContext';
import { useCatalogue } from '../hooks/useCatalogue';
import {
  Pencil, Camera, X, Mountain, Bookmark, Calendar, CheckCircle2, ChevronRight, Plus, Compass,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch, ApiError } from '../lib/api';
import { compressImageFile } from '../lib/imageCompress';
import { trekPath } from '../lib/discovery';
import { formatShortDate } from '../lib/packing';
import { FALLBACK_TREK_IMAGE, getMonogramAvatar, resolveAvatar } from '../lib/trekImages';
import type { AuthUser, Bookmark as BookmarkType, Trek, Trip } from '../types';

type ProfileTab = 'completed' | 'planned' | 'saved' | 'authored';

const EmptyTabState = ({ tab }: { tab: ProfileTab }) => {
  const config = {
    completed: {
      icon: <CheckCircle2 size={36} style={{ color: 'var(--accent-green)', margin: '0 auto 12px' }} />,
      title: 'No completed treks logged yet',
      body: 'Once a planned trip finishes, mark it completed in the Trip Planner to track your trail history and stats.',
      cta: { label: 'Open Trip Planner', to: '/trips' },
    },
    planned: {
      icon: <Calendar size={36} style={{ color: 'var(--accent-amber)', margin: '0 auto 12px' }} />,
      title: 'No upcoming trips planned',
      body: 'Pick any trek to set dates, estimate costs, build a packing checklist, and share your itinerary.',
      cta: { label: 'Find a Trek', to: '/finder' },
    },
    saved: {
      icon: <Bookmark size={36} style={{ color: 'var(--accent-green)', margin: '0 auto 12px' }} />,
      title: 'No saved treks yet',
      body: 'Bookmark treks you want to hike so you can compare and plan them later.',
      cta: { label: 'Explore Treks', to: '/' },
    },
    authored: {
      icon: <Mountain size={36} style={{ color: 'var(--accent-green)', margin: '0 auto 12px' }} />,
      title: 'No submitted treks yet',
      body: 'Share a trail you know with the community.',
      cta: { label: 'Add a Trek', to: '/create' },
    },
  };
  const c = config[tab];
  return (
    <div className="ss-empty-box" style={{ padding: '40px 24px' }}>
      {c.icon}
      <h3>{c.title}</h3>
      <p>{c.body}</p>
      <Link to={c.cta.to} className="ss-btn-primary">
        <Plus size={14} /> {c.cta.label}
      </Link>
    </div>
  );
};

const Profile = () => {
  const { user, dispatch } = useAuthContext();
  const { treks: catalogue } = useCatalogue();
  const [name, setName] = useState(user?.name || '');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const fallbackAvatar = getMonogramAvatar(user?.name || user?.email);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState(resolveAvatar(user?.profilePicture, user?.name || user?.email));
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('completed');
  const [authoredVisible, setAuthoredVisible] = useState(12);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [saved, setSaved] = useState<BookmarkType[]>([]);
  const [authored, setAuthored] = useState<Trek[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    document.title = 'My Profile — SummitSphere';
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(resolveAvatar(user?.profilePicture, user?.name || user?.email));
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile, user?.profilePicture, user?.name, user?.email]);

  useEffect(() => {
    if (!user) return;
    const ctrl = new AbortController();
    setDataLoading(true);
    Promise.all([
      apiFetch<Trip[]>('/api/trips', { token: user.token, signal: ctrl.signal }).catch(() => []),
      apiFetch<BookmarkType[]>('/api/bookmarks', { token: user.token, signal: ctrl.signal }).catch(() => []),
      apiFetch<Trek[]>(`/api/treks?user_id=${user.id}`, { token: user.token, signal: ctrl.signal }).catch(() => []),
    ])
      .then(([tripList, savedList, authoredList]) => {
        if (ctrl.signal.aborted) return;
        setTrips(tripList);
        setSaved(savedList.filter((b) => b.trekId));
        setAuthored(authoredList);
      })
      .finally(() => { if (!ctrl.signal.aborted) setDataLoading(false); });
    return () => ctrl.abort();
  }, [user]);

  const trekMap = useMemo(() => new Map(catalogue.map((t) => [t._id, t])), [catalogue]);
  const completedTrips = useMemo(() => trips.filter((t) => t.completed), [trips]);
  const plannedTrips = useMemo(() => trips.filter((t) => !t.completed), [trips]);

  const personalStats = useMemo(() => {
    const days = completedTrips.reduce((sum, t) => sum + (t.days?.length || 1), 0);
    const states = new Set<string>();
    let highestM = 0;
    for (const trip of completedTrips) {
      const t = trekMap.get(trip.trekId);
      if (t?.state) states.add(t.state);
      const elev = t?.facts?.highPointM || (t?.maxAltitude ? Math.round(t.maxAltitude * 0.3048) : 0);
      if (elev > highestM) highestM = elev;
    }
    return { days, statesCount: states.size, highestM };
  }, [completedTrips, trekMap]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    const formData = new FormData();
    formData.append('name', name);
    if (selectedFile) {
      formData.append('image', await compressImageFile(selectedFile, 800, 0.85));
    }
    try {
      const updated = await apiFetch<Partial<AuthUser>>('/api/user/update-avatar', {
        method: 'PUT',
        token: user.token,
        body: formData,
      });
      dispatch({
        type: 'UPDATE_USER',
        payload: {
          name: updated.name,
          profilePicture: updated.profilePicture,
          email: updated.email,
        },
      });
      setIsEditing(false);
      setSuccess('Profile updated!');
      setSelectedFile(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return <div style={{ padding: '80px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading…</div>;

  const statTabs: Array<{ id: ProfileTab; label: string; icon: React.ReactNode; val: number }> = [
    { id: 'completed', label: 'Completed', icon: <CheckCircle2 size={20} />, val: completedTrips.length },
    { id: 'planned', label: 'Planned', icon: <Calendar size={20} />, val: plannedTrips.length },
    { id: 'saved', label: 'Saved', icon: <Bookmark size={20} />, val: saved.length },
    { id: 'authored', label: 'Created', icon: <Mountain size={20} />, val: authored.length },
  ];

  return (
    <div className="page-shell">
      <div className="page-container-md">
        <div className="page-header-row" style={{ marginBottom: '24px' }}>
          <h1 className="page-title">My Profile</h1>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Link to="/trips" className="ss-btn-ghost">
              <Compass size={14} /> Trip Planner
            </Link>
            <button
              type="button"
              onClick={() => {
                setIsEditing((prev) => !prev);
                setName(user.name);
                setSelectedFile(null);
                setError(null);
                setSuccess(null);
              }}
              className={isEditing ? 'ss-btn-danger-sm' : 'ss-btn-ghost'}
              style={isEditing ? { padding: '9px 15px' } : undefined}
            >
              {isEditing ? <><X size={14} /> Cancel</> : <><Pencil size={14} /> Edit Profile</>}
            </button>
          </div>
        </div>

        <div className="ss-card" style={{ padding: '26px', marginBottom: '20px' }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <img
                src={previewUrl || fallbackAvatar}
                alt="Avatar"
                style={{ width: '92px', height: '92px', borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--border-primary)', boxShadow: 'var(--shadow-md)', display: 'block' }}
                onError={(e) => { e.currentTarget.src = fallbackAvatar; }}
              />
              {isEditing && (
                <button
                  type="button"
                  aria-label="Change profile photo"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    position: 'absolute',
                    right: '-2px',
                    bottom: '-2px',
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    background: 'var(--accent-green)',
                    color: 'var(--accent-green-fg)',
                    border: '2px solid var(--bg-card)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <Camera size={15} />
                </button>
              )}
              <input type="file" ref={fileInputRef} onChange={handleFileChange} style={{ display: 'none' }} accept="image/jpeg,image/png,image/webp" />
            </div>

            <div style={{ flex: 1, minWidth: 'min(100%, 200px)', overflowWrap: 'anywhere' }}>
              <span className="ss-pill-green" style={{ marginBottom: '8px' }}>
                {user.role === 'admin' ? 'Admin' : 'Member'}
              </span>
              {isEditing ? (
                <input
                  type="text"
                  required
                  minLength={2}
                  aria-label="Display name"
                  className="profile-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ display: 'block', width: '100%', fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '26px', color: 'var(--text-primary)', background: 'transparent', border: 'none', borderBottom: '2px solid var(--accent-green)', outline: 'none', marginBottom: '6px' }}
                />
              ) : (
                <h2 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '26px', color: 'var(--text-primary)', letterSpacing: '-0.02em', marginBottom: '4px' }}>
                  {user.name}
                </h2>
              )}
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>{user.email}</p>
              {error && <p style={{ fontSize: '12px', color: 'var(--accent-rose)', marginTop: '8px', fontWeight: 600 }}>{error}</p>}
              {success && <p style={{ fontSize: '12px', color: 'var(--accent-green)', marginTop: '8px', fontWeight: 600 }}>{success}</p>}
              {isEditing && (
                <button type="submit" disabled={isLoading} className="ss-btn-primary" style={{ marginTop: '12px' }}>
                  {isLoading ? 'Saving…' : 'Save Changes'}
                </button>
              )}
            </div>
          </form>

          {completedTrips.length > 0 && (
            <div className="profile-trail-summary">
              <div><span>Days trekked</span><strong>{personalStats.days}</strong></div>
              <div><span>States explored</span><strong>{personalStats.statesCount}</strong></div>
              <div><span>Highest point</span><strong>{personalStats.highestM ? `${personalStats.highestM.toLocaleString('en-IN')} m` : '—'}</strong></div>
            </div>
          )}
        </div>

        <div className="profile-stats-grid">
          {statTabs.map((stat) => (
            <button
              key={stat.id}
              type="button"
              onClick={() => setActiveTab(stat.id)}
              aria-pressed={activeTab === stat.id}
              className={`profile-stat-btn ${activeTab === stat.id ? 'active' : ''}`}
            >
              <span className="profile-stat-icon">{stat.icon}</span>
              <strong>{stat.val}</strong>
              <small>{stat.label}</small>
            </button>
          ))}
        </div>

        <section className="ss-card fade-up" style={{ padding: '22px' }}>
          <div className="planner-section-head" style={{ marginBottom: '16px' }}>
            <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '20px', color: 'var(--text-primary)' }}>
              {activeTab === 'completed' ? 'Completed Trail Log'
                : activeTab === 'planned' ? 'Planned Trips'
                  : activeTab === 'saved' ? 'Saved Treks'
                    : 'Created Treks'}
            </h3>
            {(activeTab === 'completed' || activeTab === 'planned') && (
              <Link to="/trips" className="ss-btn-ghost-sm">Manage All →</Link>
            )}
          </div>

          {dataLoading ? (
            <div style={{ display: 'grid', gap: '10px' }}>
              {[0, 1].map((i) => <div key={i} className="shimmer" style={{ height: '72px', borderRadius: '12px' }} />)}
            </div>
          ) : activeTab === 'completed' || activeTab === 'planned' ? (
            (activeTab === 'completed' ? completedTrips : plannedTrips).length === 0 ? (
              <EmptyTabState tab={activeTab} />
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {(activeTab === 'completed' ? completedTrips : plannedTrips).map((trip) => {
                  const t = trekMap.get(trip.trekId);
                  return (
                    <Link key={trip._id} to={`/trips/${trip._id}`} className="profile-list-row">
                      <img src={t?.thumb || t?.imageUrl || FALLBACK_TREK_IMAGE} alt="" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="profile-row-title">{trip.name}</p>
                        <p className="profile-row-sub">
                          {formatShortDate(trip.start)} · {trip.days.length} {trip.days.length === 1 ? 'day' : 'days'} · {trip.people} {trip.people === 1 ? 'trekker' : 'trekkers'}
                        </p>
                      </div>
                      <ChevronRight size={16} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
                    </Link>
                  );
                })}
              </div>
            )
          ) : activeTab === 'saved' ? (
            saved.length === 0 ? (
              <EmptyTabState tab="saved" />
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {saved.map((b) => {
                  const t = b.trekId!;
                  const cat = trekMap.get(t._id) || t;
                  return (
                    <Link key={b._id} to={trekPath(cat)} className="profile-list-row">
                      <img src={cat.thumb || cat.imageUrl || FALLBACK_TREK_IMAGE} alt="" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="profile-row-title">{cat.name}</p>
                        <p className="profile-row-sub">{cat.state} · {cat.difficulty} · {cat.duration}d</p>
                      </div>
                      <ChevronRight size={16} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
                    </Link>
                  );
                })}
              </div>
            )
          ) : authored.length === 0 ? (
            <EmptyTabState tab="authored" />
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {authored.slice(0, authoredVisible).map((t) => (
                <Link key={t._id} to={trekPath(t)} className="profile-list-row">
                  <img src={t.thumb || t.imageUrl || FALLBACK_TREK_IMAGE} alt="" loading="lazy" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="profile-row-title">
                      {t.name} {!t.isModerated && <span className="ss-pill-amber" style={{ marginLeft: '6px' }}>Pending review</span>}
                    </p>
                    <p className="profile-row-sub">{t.state} · {t.difficulty} · {t.duration}d</p>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
                </Link>
              ))}
              {authored.length > authoredVisible && (
                <div style={{ textAlign: 'center', paddingTop: '8px' }}>
                  <button
                    type="button"
                    className="ss-btn-ghost"
                    onClick={() => setAuthoredVisible((n) => n + 12)}
                  >
                    Show More ({authored.length - authoredVisible} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Profile;
