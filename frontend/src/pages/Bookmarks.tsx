import { useEffect, useState } from 'react';
import { useAuthContext } from '../hooks/useAuthContext';
import TrekCard, { TrekCardSkeleton } from '../components/TrekCard';
import { Bookmark as BookmarkIcon, Mountain, Trash2, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { trekPath } from '../lib/discovery';
import { listOfflineTreks, removeTrekOffline, type OfflineTrekRecord } from '../lib/offline';
import { getTrekImage } from '../lib/trekImages';
import type { Bookmark } from '../types';

const Bookmarks = () => {
  const { user } = useAuthContext();
  const [saved, setSaved] = useState<Bookmark[]>([]);
  const [offline, setOffline] = useState<OfflineTrekRecord[]>(() => listOfflineTreks());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Saved Treks — SummitSphere';
  }, []);

  useEffect(() => {
    if (!user) return;
    const fetchSaved = async () => {
      try {
        const data = await apiFetch<Bookmark[]>('/api/bookmarks', { token: user.token });
        setSaved(data);
      } catch {
        setSaved([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSaved();
  }, [user]);

  const handleRemoveBookmark = async (trekId: string) => {
    if (!user) return;
    try {
      await apiFetch(`/api/bookmarks/${trekId}`, { method: 'DELETE', token: user.token });
      setSaved((prev) => prev.filter((item) => item.trekId?._id !== trekId));
    } catch {
      // Keep UI unchanged on failure
    }
  };

  const handleRemoveOffline = (trekId: string) => {
    removeTrekOffline(trekId);
    setOffline(listOfflineTreks());
  };

  return (
    <div className="page-shell">
      <div className="page-container-lg">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '28px' }}>
          <div style={{ width: '46px', height: '46px', background: 'var(--accent-green-bg)', borderRadius: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <BookmarkIcon size={20} style={{ color: 'var(--accent-green)' }} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 className="page-title">Saved Treks</h1>
            <p className="page-subtitle">
              {saved.length} {saved.length === 1 ? 'trek' : 'treks'} bookmarked · {offline.length} saved offline on this device
            </p>
          </div>
        </div>

        {loading ? (
          <div className="trek-grid">
            {[...Array(3)].map((_, i) => <TrekCardSkeleton key={i} />)}
          </div>
        ) : saved.length > 0 ? (
          <div className="trek-grid">
            {saved.map((b) =>
              b.trekId ? (
                <div key={b._id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <TrekCard
                    trek={{ ...b.trekId, imageUrl: getTrekImage(b.trekId.name || '', b.trekId.imageUrl) }}
                    onDeleted={(deletedId) => setSaved((prev) => prev.filter((item) => item.trekId?._id !== deletedId))}
                  />
                  <button
                    type="button"
                    className="ss-btn-ghost-sm"
                    onClick={() => handleRemoveBookmark(b.trekId!._id)}
                    style={{ alignSelf: 'flex-end' }}
                  >
                    <Trash2 size={12} /> Remove bookmark
                  </button>
                </div>
              ) : null,
            )}
          </div>
        ) : (
          <div className="ss-empty-box">
            <Mountain size={44} style={{ margin: '0 auto 14px', color: 'var(--border-primary)' }} />
            <h3>No saved treks yet</h3>
            <p>Bookmark treks to compare and plan them later.</p>
            <Link to="/" className="ss-btn-primary">Explore Treks</Link>
          </div>
        )}

        <section style={{ marginTop: '48px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <WifiOff size={18} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
            <h2 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '24px', color: 'var(--text-primary)' }}>
              Offline Guides on This Device
            </h2>
          </div>

          {offline.length === 0 ? (
            <div className="ss-card" style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Tap <strong>Save Offline</strong> on any trek page to keep its guide, route details, permits, and itinerary available when you lose mobile signal.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {offline.map((rec) => (
                <div key={rec.trek._id} className="ss-card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <Link to={trekPath(rec.trek)} style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
                      {rec.trek.name}
                    </Link>
                    <p className="ss-muted-note">
                      {rec.trek.state} · {rec.trek.difficulty} · Saved {new Date(rec.savedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Link to={trekPath(rec.trek)} className="ss-btn-ghost-sm">Open Guide</Link>
                    <button
                      type="button"
                      className="ss-btn-danger-icon"
                      aria-label={`Remove ${rec.trek.name} offline copy`}
                      onClick={() => handleRemoveOffline(rec.trek._id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Bookmarks;
