import { useState, useEffect, type ComponentType, type ReactNode } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthContext } from '../hooks/useAuthContext';
import { invalidateCatalogue } from '../hooks/useCatalogue';
import PageLoader from '../components/PageLoader';
import { apiFetch, ApiError } from '../lib/api';
import type { Review, ToastState, Trek } from '../types';
import { ShieldAlert, Trash2, Check, LayoutDashboard, Eye, Mountain } from 'lucide-react';

const EmptyState = ({ icon: Icon, title, subtitle }: { icon: ComponentType<{ size?: number; style?: React.CSSProperties }>; title: string; subtitle: string }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '56px 24px', background: 'var(--bg-card)', border: '2px dashed var(--border-primary)', borderRadius: '18px', textAlign: 'center' }}>
    <div style={{ width: '52px', height: '52px', background: 'var(--bg-secondary)', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
      <Icon size={24} style={{ color: 'var(--text-faint)' }} />
    </div>
    <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '18px', color: 'var(--text-primary)', marginBottom: '5px' }}>{title}</h3>
    <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{subtitle}</p>
  </div>
);

type AdminTab = 'treks' | 'moderation';

const AdminDashboard = () => {
  const { user, authReady } = useAuthContext();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AdminTab>('treks');
  const [trekQueue, setTrekQueue] = useState<Trek[]>([]);
  const [reportedReviews, setReportedReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' });

  useEffect(() => {
    document.title = 'Admin — SummitSphere';
  }, []);

  useEffect(() => {
    if (!toast.show) return;
    const t = setTimeout(() => setToast((p) => ({ ...p, show: false })), 3000);
    return () => clearTimeout(t);
  }, [toast.show]);

  useEffect(() => {
    if (!authReady) return;
    if (!user || user.role !== 'admin') {
      navigate('/', { replace: true });
      return;
    }

    const loadDashboard = async () => {
      setLoading(true);
      try {
        const [queueData, modData] = await Promise.all([
          apiFetch<Trek[]>('/api/admin/treks/queue', { token: user.token }),
          apiFetch<Review[]>('/api/reviews/reported', { token: user.token }),
        ]);
        setTrekQueue(queueData);
        setReportedReviews(modData);
      } catch (err) {
        setToast({ show: true, message: err instanceof ApiError ? err.message : 'Failed to load dashboard.', variant: 'error' });
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, [authReady, user, navigate]);

  const handleTrekAction = async (id: string, action: 'approve' | 'delete') => {
    if (!user) return;
    try {
      if (action === 'approve') {
        await apiFetch(`/api/admin/treks/${id}/clear`, { method: 'PATCH', token: user.token });
        setToast({ show: true, message: 'Trek approved.', variant: 'success' });
      } else {
        await apiFetch(`/api/admin/treks/${id}`, { method: 'DELETE', token: user.token });
        setToast({ show: true, message: 'Trek rejected and removed.', variant: 'success' });
      }
      setTrekQueue((prev) => prev.filter((t) => t._id !== id));
      invalidateCatalogue();
    } catch {
      setToast({ show: true, message: 'Trek moderation failed.', variant: 'error' });
    }
  };

  const handleReviewAction = async (id: string, action: 'resolve' | 'delete') => {
    if (!user) return;
    try {
      if (action === 'delete') {
        await apiFetch(`/api/reviews/${id}`, { method: 'DELETE', token: user.token });
        setToast({ show: true, message: 'Review deleted.', variant: 'success' });
      } else {
        await apiFetch(`/api/reviews/${id}/resolve`, { method: 'PATCH', token: user.token });
        setToast({ show: true, message: 'Report dismissed.', variant: 'success' });
      }
      setReportedReviews((prev) => prev.filter((r) => r._id !== id));
    } catch {
      setToast({ show: true, message: 'Moderation failed.', variant: 'error' });
    }
  };

  if (loading) return <PageLoader />;

  const tabs: Array<{ id: AdminTab; label: string; icon: ReactNode; count: number }> = [
    { id: 'treks', label: 'Trek Queue', icon: <Mountain size={14} />, count: trekQueue.length },
    { id: 'moderation', label: 'Reports', icon: <ShieldAlert size={14} />, count: reportedReviews.length },
  ];

  const actionBtn = (label: ReactNode, onClick: () => void, variant: 'green' | 'rose' = 'green') => {
    const c =
      variant === 'green'
        ? { bg: 'var(--accent-green-bg)', color: 'var(--accent-green)', hover: 'var(--accent-green)', hoverFg: 'var(--accent-green-fg)' }
        : { bg: 'var(--accent-rose-bg)', color: 'var(--accent-rose)', hover: 'var(--accent-rose)', hoverFg: '#ffffff' };
    return (
      <button
        type="button"
        onClick={onClick}
        style={{
          padding: '8px 14px',
          background: c.bg,
          color: c.color,
          border: `1px solid color-mix(in srgb, ${c.color} 26%, transparent)`,
          borderRadius: '9px',
          cursor: 'pointer',
          fontFamily: 'Syne, sans-serif',
          fontWeight: 700,
          fontSize: '11px',
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          transition: 'all 0.2s',
          whiteSpace: 'nowrap',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = c.hover;
          e.currentTarget.style.color = c.hoverFg;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = c.bg;
          e.currentTarget.style.color = c.color;
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <div style={{ minHeight: 'var(--page-height)', background: 'var(--bg-primary)', padding: 'clamp(24px, 4vw, 40px) var(--gutter) 48px', transition: 'background 0.3s ease' }}>
      {toast.show && (
        <div
          style={{
            position: 'fixed',
            top: '80px',
            right: '16px',
            left: 'auto',
            maxWidth: 'calc(100vw - 32px)',
            zIndex: 9500,
            padding: '11px 18px',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-lg)',
            fontWeight: 700,
            fontSize: '12px',
            background: toast.variant === 'error' ? 'var(--accent-rose-bg)' : 'var(--accent-green-bg)',
            color: toast.variant === 'error' ? 'var(--accent-rose)' : 'var(--accent-green)',
            border: `1px solid ${toast.variant === 'error' ? 'var(--accent-rose)' : 'var(--accent-green)'}`,
          }}
        >
          {toast.message}
        </div>
      )}

      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '26px' }}>
          <div style={{ width: '42px', height: '42px', background: 'var(--accent-green-bg)', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <LayoutDashboard size={19} style={{ color: 'var(--accent-green)' }} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: 'clamp(26px, 4vw, 38px)', color: 'var(--text-primary)', letterSpacing: '-0.03em', lineHeight: 1 }}>
              Admin
            </h1>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', marginTop: '4px' }}>
              Logged in as <span style={{ color: 'var(--accent-green)' }}>{user?.name}</span>
            </p>
          </div>
        </div>

        <div className="ss-tabs" style={{ marginBottom: '20px' }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={activeTab === tab.id ? 'active' : ''}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.icon} {tab.label}
              {tab.count > 0 && (
                <span
                  style={{
                    background: activeTab === tab.id ? 'color-mix(in srgb, var(--accent-green-fg) 20%, transparent)' : 'var(--bg-secondary)',
                    color: activeTab === tab.id ? 'var(--accent-green-fg)' : 'var(--text-muted)',
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: '20px',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab === 'treks' &&
          (trekQueue.length === 0 ? (
            <EmptyState icon={Mountain} title="Queue Empty" subtitle="No submitted treks awaiting moderation." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {trekQueue.map((trek) => {
                const author = typeof trek.user_id === 'object' ? trek.user_id : null;
                return (
                  <div key={trek._id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '18px 20px', boxShadow: 'var(--shadow-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 'min(220px, 100%)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                        <span style={{ padding: '2px 10px', background: 'var(--accent-amber-bg)', color: 'var(--accent-amber)', borderRadius: '20px', fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                          Pending
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {trek.state} · {trek.difficulty} · {trek.duration} days
                        </span>
                      </div>
                      <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '18px', color: 'var(--text-primary)' }}>
                        {trek.name}
                      </h3>
                      {author?.name && (
                        <p style={{ fontSize: '11px', color: 'var(--text-faint)', marginTop: '4px' }}>
                          Submitted by {author.name} {author.email ? `(${author.email})` : ''}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Link to={`/trek/${trek._id}`} title="Inspect Trek" style={{ padding: '7px', background: 'var(--bg-secondary)', border: '1px solid var(--border-light)', borderRadius: '8px', display: 'flex', color: 'var(--text-muted)' }}>
                        <Eye size={14} />
                      </Link>
                      {actionBtn(<><Check size={12} /> Approve</>, () => handleTrekAction(trek._id, 'approve'), 'green')}
                      {actionBtn(<><Trash2 size={12} /> Reject</>, () => handleTrekAction(trek._id, 'delete'), 'rose')}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

        {activeTab === 'moderation' &&
          (reportedReviews.length === 0 ? (
            <EmptyState icon={ShieldAlert} title="All Clear" subtitle="No reported reviews to moderate." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {reportedReviews.map((review) => {
                const trekRef = typeof review.trekId === 'object' ? review.trekId : null;
                return (
                  <div key={review._id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '18px 20px', boxShadow: 'var(--shadow-sm)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 'min(220px, 100%)', overflowWrap: 'anywhere' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                          <span style={{ display: 'inline-block', padding: '2px 10px', background: 'var(--accent-rose-bg)', color: 'var(--accent-rose)', borderRadius: '20px', fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                            Reported
                          </span>
                          {review.userName && <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>by {review.userName}</span>}
                        </div>
                        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.6, overflowWrap: 'anywhere' }}>"{review.comment}"</p>
                        {trekRef?.name && (
                          <p style={{ fontSize: '11px', color: 'var(--text-faint)', marginTop: '6px' }}>
                            On trek: <strong style={{ color: 'var(--text-muted)' }}>{trekRef.name}</strong>
                          </p>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', flexShrink: 0 }}>
                        {actionBtn('Dismiss', () => handleReviewAction(review._id, 'resolve'), 'green')}
                        {actionBtn(<><Trash2 size={12} /> Delete</>, () => handleReviewAction(review._id, 'delete'), 'rose')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
      </div>
    </div>
  );
};

export default AdminDashboard;
