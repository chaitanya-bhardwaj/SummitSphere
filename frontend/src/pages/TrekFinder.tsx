import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Compass, MapPin, SlidersHorizontal, Sparkles } from 'lucide-react';
import Footer from '../components/Footer';
import { useCatalogue } from '../hooks/useCatalogue';
import { cities, duration, levels, months, price, range, recommend, summary, trekPath, type Point } from '../lib/discovery';
import { getTrekImage } from '../lib/trekImages';

const BUDGET_OPTIONS = [
  { label: 'Any budget', value: 0 },
  { label: 'Up to ₹3,000', value: 3000 },
  { label: 'Up to ₹6,000', value: 6000 },
  { label: 'Up to ₹10,000', value: 10000 },
  { label: 'Up to ₹15,000', value: 15000 },
  { label: 'Up to ₹25,000', value: 25000 },
];

const EXPERIENCE_LABELS: Record<string, string> = {
  Easy: 'First-timer (Easy)',
  Moderate: 'Regular hiker (Up to Moderate)',
  Hard: 'Experienced (All incl. Hard)',
};

export default function TrekFinder() {
  const { treks, status, waking, reload } = useCatalogue();
  const currentMonth = months[new Date().getMonth()];

  const [city, setCity] = useState('Delhi');
  const [customPoint, setCustomPoint] = useState<Point | null>(null);
  const [budget, setBudget] = useState(10000);
  const [days, setDays] = useState(5);
  const [month, setMonth] = useState(currentMonth);
  const [level, setLevel] = useState('Moderate');
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Trek Finder — SummitSphere';
    window.scrollTo(0, 0);
  }, []);

  const fromPoint: Point | undefined = city === 'GPS'
    ? (customPoint || undefined)
    : city ? cities[city] : undefined;

  const matches = useMemo(
    () => recommend(treks, { from: fromPoint, fromLabel: city && city !== 'GPS' ? city : undefined, budget, days, month, level }),
    [treks, fromPoint, city, budget, days, month, level],
  );

  // Fallback suggestions if exact filters return nothing (never jump Easy -> Hard)
  const relaxed = useMemo(() => {
    if (matches.length > 0 || !treks.length) return [];
    const nextLevel = level === 'Easy' ? 'Moderate' : level;
    return recommend(treks, { from: fromPoint, fromLabel: city && city !== 'GPS' ? city : undefined, budget: 0, days: Math.max(days + 3, 7), month, level: nextLevel });
  }, [matches.length, treks, fromPoint, city, days, month, level]);

  const useMyLocation = () => {
    setGeoMsg(null);
    if (!navigator.geolocation) {
      setGeoMsg('Location is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomPoint([pos.coords.longitude, pos.coords.latitude]);
        setCity('GPS');
      },
      () => {
        setGeoMsg('Location access denied. Pick a departure city instead.');
      },
    );
  };

  return (
    <>
    <div className="page-shell">
      <div className="page-container-lg">
        <header className="finder-header">
          <div>
            <p className="ss-kicker"><Compass size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> Personalised Trek Finder</p>
            <h1 className="page-title">Find Your Next Trek</h1>
            <p className="page-subtitle">
              Answer five quick questions to match trails from our 72-trek catalogue by season, estimated budget, distance, and experience.
            </p>
          </div>
        </header>

        <div className="finder-layout">
          <section className="ss-card finder-form" aria-label="Trek preferences">
            <h2 className="ss-section-title"><SlidersHorizontal size={16} /> Your Preferences</h2>

            <div className="ss-field">
              <span>1. Where are you travelling from?</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  aria-label="Departure city"
                  className="ss-select"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  style={{ flex: 1 }}
                >
                  <option value="">Anywhere in India</option>
                  {customPoint && <option value="GPS">My current location</option>}
                  {Object.keys(cities).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button type="button" className="ss-btn-ghost-sm" onClick={useMyLocation} title="Use browser location">
                  <MapPin size={14} /> GPS
                </button>
              </div>
              {geoMsg && <p className="ss-muted-note" style={{ color: 'var(--accent-rose)' }}>{geoMsg}</p>}
            </div>

            <div className="ss-field">
              <span>
                2. Estimated budget per person
                <small className="ss-inline-hint" style={{ display: 'block', marginTop: '2px' }}>Excludes travel to the region</small>
              </span>
              <div className="finder-pill-grid">
                {BUDGET_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={budget === opt.value}
                    className={`finder-pill ${budget === opt.value ? 'active' : ''}`}
                    onClick={() => setBudget(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ss-field">
              <span>3. Days available: <strong>up to {days} {days === 1 ? 'day' : 'days'}</strong></span>
              <input
                type="range"
                min={1}
                max={12}
                value={days}
                aria-label="Maximum days available"
                onChange={(e) => setDays(Number(e.target.value))}
                className="finder-slider"
              />
              <div className="finder-slider-labels">
                <span>1 day</span><span>4 days</span><span>7 days</span><span>12 days</span>
              </div>
            </div>

            <div className="ss-field">
              <span>4. Which month are you travelling?</span>
              <div className="finder-months-grid">
                {months.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={month === m}
                    className={`finder-pill ${month === m ? 'active' : ''}`}
                    onClick={() => setMonth(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="ss-field">
              <span>5. Trekking experience</span>
              <div className="finder-level-stack">
                {levels.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={level === lvl}
                    className={`finder-pill ${level === lvl ? 'active' : ''}`}
                    onClick={() => setLevel(lvl)}
                  >
                    {EXPERIENCE_LABELS[lvl]}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="finder-results" aria-live="polite">
            <div className="finder-results-head">
              <h2>
                {status === 'loading'
                  ? 'Matching treks…'
                  : matches.length > 0
                    ? `Top ${matches.length} ${matches.length === 1 ? 'Recommendation' : 'Recommendations'} for ${month}`
                    : `No exact matches for ${month}`}
              </h2>
              <span className="ss-muted-note">
                {budget > 0 ? `Within est. ${price(budget)} · ` : 'Any budget · '}up to {days}d · {level}
              </span>
            </div>

            {status === 'loading' ? (
              <div style={{ display: 'grid', gap: '16px' }}>
                {waking && (
                  <div className="ss-notice-banner">
                    <span>Server is waking up. First load can take a few seconds...</span>
                  </div>
                )}
                {[0, 1, 2].map((i) => <div key={i} className="shimmer" style={{ height: '160px', borderRadius: '16px' }} />)}
              </div>
            ) : status === 'error' ? (
              <div className="ss-alert-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                <span>Could not reach the server. It may still be waking up.</span>
                <button type="button" onClick={reload} className="ss-btn-ghost-sm">
                  Try Again
                </button>
              </div>
            ) : matches.length > 0 ? (
              <div className="finder-cards">
                {matches.map(({ t, reasons }, idx) => {
                  const facts = summary(t);
                  return (
                    <article key={t._id} className="ss-card finder-match-card">
                      <Link to={trekPath(t)} className="finder-match-thumb">
                        <img src={t.thumb || getTrekImage(t.name, t.imageUrl)} alt={t.name} loading="lazy" />
                        <span className="finder-rank">#{idx + 1}</span>
                      </Link>
                      <div className="finder-match-body">
                        <div className="finder-match-top">
                          <div>
                            <p className="finder-match-state"><MapPin size={11} /> {t.state}</p>
                            <h3><Link to={trekPath(t)}>{t.name}</Link></h3>
                          </div>
                          <span className="diff-badge">
                            <span className={`diff-dot diff-dot-${t.difficulty.toLowerCase()}`} aria-hidden="true" />
                            {t.difficulty}
                          </span>
                        </div>

                        <div className="finder-reasons">
                          {reasons.map((r) => <span key={r} className="finder-reason-tag">{r}</span>)}
                        </div>

                        {facts?.distance && (
                          <p className="ss-muted-note" style={{ marginTop: '6px' }}>
                            Walk: {facts.distance}{facts.highPointM ? ` · High point: ${facts.highPointM.toLocaleString('en-IN')} m` : ''}
                          </p>
                        )}

                        <div className="finder-match-actions">
                          <Link to={trekPath(t)} className="ss-btn-primary">
                            View Guide <ArrowRight size={14} />
                          </Link>
                          <Link to={`/plan/${t.slug || t._id}`} className="ss-btn-ghost-sm">
                            <Calendar size={13} /> Plan Trip
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="ss-empty-box">
                <Sparkles size={32} style={{ color: 'var(--accent-amber)', margin: '0 auto 10px' }} />
                <h3>Tight constraints for {month}</h3>
                <p>Try adding a couple more days, raising the estimated budget, or picking a nearby month.</p>
                {relaxed.length > 0 && (
                  <div className="finder-relaxed">
                    <p className="ss-kicker" style={{ marginBottom: '12px' }}>Closest options in {month} (relaxed budget/days)</p>
                    <div className="finder-relaxed-list">
                      {relaxed.slice(0, 3).map(({ t }) => (
                        <Link key={t._id} to={trekPath(t)} className="finder-relaxed-item">
                          <strong>{t.name}</strong>
                          <span>{t.state} · {duration(t)} · {t.difficulty} · {range(summary(t)?.budget)}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
    <Footer />
    </>
  );
}
