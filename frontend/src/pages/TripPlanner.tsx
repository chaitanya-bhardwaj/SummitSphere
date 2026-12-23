import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar, Check, CheckCircle2, ChevronLeft, Copy, Link2, Lock, Plus, RotateCcw,
  Save, Share2, Trash2, Users, Wallet,
} from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { price, trekPath } from '../lib/discovery';
import { addDays, buildPackingList, formatShortDate, tripHasEnded } from '../lib/packing';
import PageLoader from '../components/PageLoader';
import type { Trek, Trip } from '../types';

function defaultStartDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

function estimateCosts(trek: Trek) {
  const low = trek.guide?.budget?.[0] || 3000;
  return {
    travel: Math.round(low * 0.35),
    stay: Math.round(low * 0.3),
    food: Math.round(low * 0.25),
    other: Math.round(low * 0.1),
  };
}

export default function TripPlanner() {
  const { trekId, tripId } = useParams<{ trekId?: string; tripId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuthContext();

  const [trek, setTrek] = useState<Trek | null>(null);
  const [savedId, setSavedId] = useState<string | undefined>(tripId);
  const [shareKey, setShareKey] = useState<string | undefined>(undefined);

  const [start, setStart] = useState(defaultStartDate);
  const [people, setPeople] = useState(2);
  const [travel, setTravel] = useState(0);
  const [stay, setStay] = useState(0);
  const [food, setFood] = useState(0);
  const [other, setOther] = useState(0);
  const [days, setDays] = useState<string[]>(['Trail day']);
  const [items, setItems] = useState<{ name: string; packed: boolean }[]>([]);
  const [newItem, setNewItem] = useState('');
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [trekId, tripId]);

  useEffect(() => {
    const ctrl = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        if (tripId) {
          if (!user) {
            navigate('/login', { replace: true });
            return;
          }
          const existing = await apiFetch<Trip>(`/api/trips/${tripId}`, { token: user.token, signal: ctrl.signal });
          const trekData = await apiFetch<Trek>(`/api/treks/${existing.trekId}`, { token: user.token, signal: ctrl.signal });
          if (ctrl.signal.aborted) return;
          setTrek(trekData);
          setSavedId(existing._id);
          setShareKey(existing.shareKey);
          setStart(existing.start);
          setPeople(existing.people);
          setTravel(existing.travel);
          setStay(existing.stay);
          setFood(existing.food);
          setOther(existing.other);
          setDays(existing.days.length ? existing.days : ['Trail day']);
          setItems(existing.items || []);
          setNotes(existing.notes || '');
          setCompleted(Boolean(existing.completed));
          document.title = `Plan ${trekData.name} — SummitSphere`;
        } else if (trekId) {
          const trekData = await apiFetch<Trek>(`/api/treks/${trekId}`, { token: user?.token, signal: ctrl.signal });
          if (ctrl.signal.aborted) return;
          setTrek(trekData);
          const initDate = defaultStartDate();
          setStart(initDate);
          const costs = estimateCosts(trekData);
          setTravel(costs.travel * 2);
          setStay(costs.stay * 2);
          setFood(costs.food * 2);
          setOther(costs.other * 2);
          const initialDays = trekData.guide?.days?.length
            ? [...trekData.guide.days]
            : trekData.itinerary?.length
              ? trekData.itinerary.map((d) => (typeof d === 'string' ? d : d.title))
              : Array.from({ length: Math.max(1, trekData.duration) }, (_, i) => `Day ${i + 1} on ${trekData.name}`);
          setDays(initialDays);
          setItems(buildPackingList(trekData, initDate));
          document.title = `Plan ${trekData.name} — SummitSphere`;
        } else {
          setError('Choose a trek to start planning.');
        }
      } catch (err) {
        if (!ctrl.signal.aborted) setError(err instanceof ApiError ? err.message : 'Could not load trip planner.');
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => ctrl.abort();
  }, [trekId, tripId, user, navigate]);

  const totalCost = travel + stay + food + other;
  const perPerson = people > 0 ? Math.round(totalCost / people) : totalCost;
  const packedCount = useMemo(() => items.filter((i) => i.packed).length, [items]);
  const packedPct = items.length ? Math.round((packedCount / items.length) * 100) : 0;
  const canMarkCompleted = tripHasEnded(start, days.length);
  const endDate = addDays(start, Math.max(0, days.length - 1));

  useEffect(() => {
    if (!canMarkCompleted && completed) setCompleted(false);
  }, [canMarkCompleted, completed]);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!trek) return;
    if (!user) {
      navigate('/login');
      return;
    }
    const cleanDays = days.map((d) => d.trim()).filter(Boolean);
    if (!cleanDays.length) {
      setError('Add at least one itinerary day.');
      return;
    }

    setSaving(true);
    setError(null);
    const payload = {
      trekId: trek._id,
      start,
      people: Math.max(1, Math.min(100, Math.round(people || 1))),
      travel: Math.max(0, Math.round(travel || 0)),
      stay: Math.max(0, Math.round(stay || 0)),
      food: Math.max(0, Math.round(food || 0)),
      other: Math.max(0, Math.round(other || 0)),
      days: cleanDays,
      items: items.filter((i) => i.name.trim()),
      notes: notes.trim(),
      completed: canMarkCompleted && completed,
    };

    try {
      const saved = savedId
        ? await apiFetch<Trip>(`/api/trips/${savedId}`, { method: 'PUT', token: user.token, body: payload })
        : await apiFetch<Trip>('/api/trips', { method: 'POST', token: user.token, body: payload });
      setSavedId(saved._id);
      setShareKey(saved.shareKey);
      flash(savedId ? 'Trip plan saved.' : 'Trip plan created.');
      if (!tripId && saved._id) {
        navigate(`/trips/${saved._id}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save trip plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleShare = async () => {
    if (!user || !savedId) return;
    setSharing(true);
    setError(null);
    try {
      const updated = await apiFetch<Trip>(`/api/trips/${savedId}/share`, {
        method: 'PATCH',
        token: user.token,
        body: { enabled: !shareKey },
      });
      setShareKey(updated.shareKey);
      flash(updated.shareKey ? 'Share link enabled.' : 'Share link revoked.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update share settings.');
    } finally {
      setSharing(false);
    }
  };

  const shareUrl = shareKey ? `${window.location.origin}/shared/${shareKey}` : '';

  const handleCopyLink = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      setError('Could not copy link automatically. Select and copy the URL below.');
    });
  };

  const addPackingItem = () => {
    const trimmed = newItem.trim();
    if (!trimmed) return;
    setItems((prev) => [...prev, { name: trimmed, packed: false }]);
    setNewItem('');
  };

  const resetPacking = () => {
    if (!trek) return;
    setItems(buildPackingList(trek, start));
  };

  if (loading) return <PageLoader />;
  if (!trek) {
    return (
      <div className="page-shell">
        <div className="page-container-md">
          <div className="ss-empty-box">
            <h3>{error || 'Trek not found'}</h3>
            <Link to="/trips" className="ss-btn-primary">Back to Trip Planner</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="page-container-lg">
        <div className="planner-topbar">
          <button type="button" className="ss-btn-ghost" onClick={() => navigate(-1)}>
            <ChevronLeft size={15} /> Back
          </button>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Link to={trekPath(trek)} className="ss-btn-ghost">Trek Guide</Link>
            {user && <Link to="/trips" className="ss-btn-ghost planner-all-trips">All Trips</Link>}
          </div>
        </div>

        <header className="planner-hero-header">
          <div>
            <p className="ss-kicker">{trek.state} · {trek.difficulty} · {trek.duration} {trek.duration === 1 ? 'day' : 'days'}</p>
            <h1 className="page-title">Plan: {trek.name}</h1>
            <p className="page-subtitle">
              {formatShortDate(start)} – {formatShortDate(endDate)}
              {trek.guide?.season && ` · Best months: ${trek.guide.season}`}
            </p>
          </div>
          <div className="planner-total-pill">
            <div>
              <span>Est. per person</span>
              <small>{price(totalCost)} total for {people}</small>
            </div>
            <strong>{price(perPerson)}</strong>
          </div>
        </header>

        {!user && (
          <div className="ss-notice-banner">
            <span>You’re previewing the trip planner. Sign in to save plans, track completed treks, and share itineraries.</span>
            <Link to="/login" className="ss-btn-primary">Sign In</Link>
          </div>
        )}

        {error && <div className="ss-alert-error">{error}</div>}
        {statusMsg && <div className="ss-alert-success">{statusMsg}</div>}

        <form onSubmit={handleSave} className="planner-grid">
          <div className="planner-col">
            {/* Dates & Group */}
            <section className="ss-card planner-section">
              <h2 className="ss-section-title"><Calendar size={17} /> Dates &amp; Group</h2>
              <div className="planner-fields-2">
                <label className="ss-field">
                  <span>Start date</span>
                  <input
                    type="date"
                    required
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    className="ss-input"
                  />
                </label>
                <label className="ss-field">
                  <span><Users size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> Group size</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={people}
                    onChange={(e) => setPeople(Number(e.target.value) || 1)}
                    className="ss-input"
                  />
                </label>
              </div>

              <label className={`planner-complete-toggle ${!canMarkCompleted ? 'disabled' : ''}`}>
                <input
                  type="checkbox"
                  checked={completed}
                  disabled={!canMarkCompleted}
                  onChange={(e) => setCompleted(e.target.checked)}
                />
                <div>
                  <strong>Mark trek as completed</strong>
                  <small>
                    {canMarkCompleted
                      ? 'Adds this trek to your Completed Log and profile stats.'
                      : 'Available once your planned end date has passed.'}
                  </small>
                </div>
              </label>
            </section>

            {/* Day-by-Day Itinerary */}
            <section className="ss-card planner-section">
              <div className="planner-section-head">
                <h2 className="ss-section-title">Itinerary ({days.length} {days.length === 1 ? 'day' : 'days'})</h2>
                <button
                  type="button"
                  className="ss-btn-ghost-sm"
                  onClick={() => setDays((prev) => [...prev, `Day ${prev.length + 1} plan`])}
                >
                  <Plus size={13} /> Add Day
                </button>
              </div>

              <div className="planner-days-list">
                {days.map((dayText, idx) => (
                  <div key={idx} className="planner-day-row">
                    <div className="planner-day-badge">
                      <strong>Day {idx + 1}</strong>
                      <span>{formatShortDate(addDays(start, idx)).replace(/ \d{4}$/, '')}</span>
                    </div>
                    <input
                      type="text"
                      aria-label={`Day ${idx + 1} itinerary`}
                      value={dayText}
                      onChange={(e) => {
                        const next = [...days];
                        next[idx] = e.target.value;
                        setDays(next);
                      }}
                      className="ss-input"
                      placeholder="Describe route, camp or travel…"
                    />
                    {days.length > 1 && (
                      <button
                        type="button"
                        className="ss-btn-danger-icon"
                        aria-label={`Remove day ${idx + 1}`}
                        onClick={() => setDays((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Expense Calculator */}
            <section className="ss-card planner-section">
              <div className="planner-section-head">
                <h2 className="ss-section-title"><Wallet size={17} /> Expense Breakdown (Group Total)</h2>
                {trek.guide?.budget?.length === 2 && (
                  <span className="ss-muted-note">
                    Guide est.: {trek.guide.budget.map(price).join('–')}/person
                  </span>
                )}
              </div>
              <div className="planner-fields-2">
                {[
                  { label: 'Travel & transfers (₹)', val: travel, set: setTravel },
                  { label: 'Stay / camping (₹)', val: stay, set: setStay },
                  { label: 'Meals & snacks (₹)', val: food, set: setFood },
                  { label: 'Permits, guide & other (₹)', val: other, set: setOther },
                ].map((f) => (
                  <label key={f.label} className="ss-field">
                    <span>{f.label}</span>
                    <input
                      type="number"
                      min={0}
                      max={10000000}
                      value={f.val}
                      onChange={(e) => f.set(Math.max(0, Number(e.target.value) || 0))}
                      className="ss-input"
                    />
                  </label>
                ))}
              </div>
              <div className="planner-cost-summary">
                <div><span>Total group cost</span><strong>{price(totalCost)}</strong></div>
                <div><span>Split per person ({people})</span><strong>{price(perPerson)}</strong></div>
              </div>
            </section>

            {/* Private Notes */}
            <section className="ss-card planner-section">
              <h2 className="ss-section-title"><Lock size={16} /> Private Notes</h2>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Driver numbers, permit booking references, train times, homestay contacts…"
                className="ss-textarea"
              />
            </section>
          </div>

          <div className="planner-col">
            {/* Personalized Packing Checklist */}
            <section className="ss-card planner-section">
              <div className="planner-section-head">
                <div>
                  <h2 className="ss-section-title"><CheckCircle2 size={17} /> Packing Checklist</h2>
                  <p className="ss-muted-note">Tailored for {trek.name} in {formatShortDate(start).split(' ')[1] || 'season'}</p>
                </div>
                <button type="button" className="ss-btn-ghost-sm" onClick={resetPacking} title="Rebuild checklist for chosen date">
                  <RotateCcw size={13} /> Reset
                </button>
              </div>

              <div className="packing-progress">
                <div className="packing-progress-bar">
                  <div style={{ width: `${packedPct}%` }} />
                </div>
                <span>{packedCount} of {items.length} packed ({packedPct}%)</span>
              </div>

              <div className="packing-add-row">
                <input
                  type="text"
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPackingItem(); } }}
                  placeholder="Add gear item…"
                  className="ss-input"
                />
                <button type="button" className="ss-btn-ghost" onClick={addPackingItem}>
                  <Plus size={14} /> Add
                </button>
              </div>

              <ul className="packing-list">
                {items.map((item, idx) => (
                  <li key={`${item.name}-${idx}`} className={item.packed ? 'packed' : ''}>
                    <label>
                      <input
                        type="checkbox"
                        checked={item.packed}
                        onChange={() => {
                          setItems((prev) => prev.map((entry, i) => (i === idx ? { ...entry, packed: !entry.packed } : entry)));
                        }}
                      />
                      <span>{item.name}</span>
                    </label>
                    <button
                      type="button"
                      className="packing-remove"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* Save & Share Actions */}
            <section className="ss-card planner-section">
              <button type="submit" disabled={saving} className="ss-btn-primary" style={{ width: '100%', padding: '13px' }}>
                <Save size={15} /> {saving ? 'Saving…' : user ? (savedId ? 'Save Changes' : 'Save Trip Plan') : 'Sign In to Save'}
              </button>

              {savedId && user && (
                <div className="planner-share-box">
                  <div className="planner-section-head">
                    <h3 className="ss-section-subtitle"><Share2 size={15} /> Shareable Itinerary</h3>
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={handleToggleShare}
                      className={shareKey ? 'ss-btn-danger-sm' : 'ss-btn-ghost-sm'}
                    >
                      {sharing ? 'Updating…' : shareKey ? 'Disable Link' : 'Create Share Link'}
                    </button>
                  </div>
                  <p className="ss-muted-note">
                    Private by default. A shared link shows only your dates and day-by-day itinerary—never your costs, notes, or packing checklist.
                  </p>
                  {shareUrl && (
                    <div className="share-url-row">
                      <input type="text" readOnly value={shareUrl} className="ss-input" aria-label="Shareable itinerary link" />
                      <button type="button" className="ss-btn-primary" onClick={handleCopyLink}>
                        {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                      </button>
                      <Link to={`/shared/${shareKey}`} className="ss-btn-ghost" title="Open shared preview">
                        <Link2 size={14} />
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </form>
      </div>
    </div>
  );
}
