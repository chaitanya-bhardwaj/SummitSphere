import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, CheckCircle2, ClipboardList, Compass, Link2, Plus, Share2, Trash2, Users, Wallet,
} from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';
import { useCatalogue } from '../hooks/useCatalogue';
import { apiFetch, ApiError } from '../lib/api';
import { price, trekPath } from '../lib/discovery';
import { addDays, formatShortDate } from '../lib/packing';
import type { Trip } from '../types';

export default function Trips() {
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const { treks } = useCatalogue();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'planned' | 'completed'>('planned');
  const [pickTrek, setPickTrek] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Trip Planner — SummitSphere';
  }, []);

  useEffect(() => {
    if (!user) return;
    const ctrl = new AbortController();
    apiFetch<Trip[]>('/api/trips', { token: user.token, signal: ctrl.signal })
      .then((data) => { if (!ctrl.signal.aborted) setTrips(data); })
      .catch((err) => {
        if (!ctrl.signal.aborted) setError(err instanceof ApiError ? err.message : 'Could not load trips.');
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [user]);

  const trekById = useMemo(() => new Map(treks.map((t) => [t._id, t])), [treks]);

  const planned = useMemo(() => trips.filter((t) => !t.completed), [trips]);
  const completed = useMemo(() => trips.filter((t) => t.completed), [trips]);
  const visible = tab === 'planned' ? planned : completed;

  const totalDaysCompleted = useMemo(
    () => completed.reduce((acc, t) => acc + (t.days?.length || 1), 0),
    [completed],
  );

  const handleDelete = async (trip: Trip) => {
    if (!user || !trip._id || !window.confirm(`Delete your "${trip.name}" trip plan?`)) return;
    try {
      await apiFetch(`/api/trips/${trip._id}`, { method: 'DELETE', token: user.token });
      setTrips((prev) => prev.filter((item) => item._id !== trip._id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete trip.');
    }
  };

  const copyShareLink = (trip: Trip) => {
    if (!trip.shareKey || !trip._id) return;
    const url = `${window.location.origin}/shared/${trip.shareKey}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(trip._id!);
      setTimeout(() => setCopiedId(null), 2000);
    }).catch(() => {
      setError('Could not copy link. Copy it from the planner page.');
    });
  };

  return (
    <div className="page-shell">
      <div className="page-container-md">
        <div className="page-header-row">
          <div>
            <h1 className="page-title">Trip Planner</h1>
            <p className="page-subtitle">Organise dates, expenses, packing lists, and completed treks.</p>
          </div>

          <div className="trip-quick-new">
            <select
              aria-label="Choose a trek to plan"
              className="ss-select"
              value={pickTrek}
              onChange={(e) => setPickTrek(e.target.value)}
            >
              <option value="">Choose a trek to plan…</option>
              {[...treks].sort((a, b) => a.name.localeCompare(b.name)).map((t) => (
                <option key={t._id} value={t.slug || t._id}>
                  {t.name} ({t.state})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="ss-btn-primary"
              disabled={!pickTrek}
              onClick={() => pickTrek && navigate(`/plan/${pickTrek}`)}
            >
              <Plus size={14} /> Plan Trip
            </button>
          </div>
        </div>

        <div className="stats-strip-3">
          <div className="ss-stat-card">
            <span className="ss-stat-label">Planned</span>
            <strong className="ss-stat-value">{planned.length}</strong>
          </div>
          <div className="ss-stat-card">
            <span className="ss-stat-label">Completed</span>
            <strong className="ss-stat-value">{completed.length}</strong>
          </div>
          <div className="ss-stat-card">
            <span className="ss-stat-label">Trail days</span>
            <strong className="ss-stat-value">{totalDaysCompleted}</strong>
          </div>
        </div>

        <div className="ss-tabs" role="tablist" aria-label="Trip sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'planned'}
            className={tab === 'planned' ? 'active' : ''}
            onClick={() => setTab('planned')}
          >
            <ClipboardList size={14} /> Planned ({planned.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'completed'}
            className={tab === 'completed' ? 'active' : ''}
            onClick={() => setTab('completed')}
          >
            <CheckCircle2 size={14} /> Completed ({completed.length})
          </button>
        </div>

        {error && <div className="ss-alert-error">{error}</div>}

        {loading ? (
          <div style={{ display: 'grid', gap: '14px' }}>
            {[0, 1, 2].map((i) => <div key={i} className="shimmer" style={{ height: '124px', borderRadius: '16px' }} />)}
          </div>
        ) : visible.length === 0 ? (
          <div className="ss-empty-box">
            <Compass size={38} style={{ color: 'var(--border-primary)', margin: '0 auto 12px' }} />
            <h3>{tab === 'planned' ? 'No planned trips yet' : 'No completed treks logged yet'}</h3>
            <p>
              {tab === 'planned'
                ? 'Pick any trek from the catalogue to build a day-by-day plan, budget, and packing checklist.'
                : 'Once a planned trip finishes, mark it completed inside the planner to record it in your trail log.'}
            </p>
            <Link to="/" className="ss-btn-primary">Browse Treks</Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '14px' }}>
            {visible.map((trip) => {
              const totalCost = (trip.travel || 0) + (trip.stay || 0) + (trip.food || 0) + (trip.other || 0);
              const perPerson = trip.people > 0 ? Math.round(totalCost / trip.people) : totalCost;
              const packedCount = trip.items.filter((i) => i.packed).length;
              const trek = trekById.get(trip.trekId);
              const endDate = addDays(trip.start, Math.max(0, trip.days.length - 1));

              return (
                <article key={trip._id} className="ss-card trip-row-card">
                  <div className="trip-row-main">
                    <div className="trip-row-badges">
                      <span className={trip.completed ? 'ss-pill-green' : 'ss-pill-muted'}>
                        {trip.completed ? 'Completed' : 'Planned'}
                      </span>
                      {trip.shareKey && (
                        <span className="ss-pill-amber">
                          <Share2 size={11} /> Shared itinerary
                        </span>
                      )}
                      {trek && <span className="trip-state-tag">{trek.state}</span>}
                    </div>

                    <h2 className="trip-row-title">
                      <Link to={`/trips/${trip._id}`}>{trip.name}</Link>
                    </h2>

                    <div className="trip-meta-list">
                      <span><Calendar size={13} /> {formatShortDate(trip.start)} – {formatShortDate(endDate)} ({trip.days.length}d)</span>
                      <span><Users size={13} /> {trip.people} {trip.people === 1 ? 'trekker' : 'trekkers'}</span>
                      <span><Wallet size={13} /> {price(totalCost)} total ({price(perPerson)}/person)</span>
                      {trip.items.length > 0 && (
                        <span><CheckCircle2 size={13} /> {packedCount}/{trip.items.length} packed</span>
                      )}
                    </div>
                  </div>

                  <div className="trip-row-actions">
                    <Link to={`/trips/${trip._id}`} className="ss-btn-primary">Open Planner</Link>
                    {trek && (
                      <Link to={trekPath(trek)} className="ss-btn-ghost">Trek Guide</Link>
                    )}
                    {trip.shareKey && (
                      <button type="button" className="ss-btn-ghost" onClick={() => copyShareLink(trip)}>
                        <Link2 size={13} /> {copiedId === trip._id ? 'Copied!' : 'Copy Link'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="ss-btn-danger-icon"
                      aria-label={`Delete ${trip.name} trip`}
                      onClick={() => handleDelete(trip)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
