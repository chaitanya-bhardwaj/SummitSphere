import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scale, X } from 'lucide-react';
import { duration, range, summary, trekPath } from '../lib/discovery';
import { getTrekImage } from '../lib/trekImages';
import type { Trek } from '../types';

interface CompareTrayProps {
  treks: Trek[];
  onRemove: (id: string) => void;
  onClear: () => void;
}

export default function CompareTray({ treks, onRemove, onClear }: CompareTrayProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (treks.length === 0) return null;

  const rows: { label: string; value: (t: Trek) => string }[] = [
    { label: 'State', value: (t) => t.state },
    { label: 'Difficulty', value: (t) => t.difficulty },
    { label: 'Duration', value: (t) => duration(t) },
    {
      label: 'High Point',
      value: (t) => {
        const hp = summary(t)?.highPointM;
        return hp ? `${hp.toLocaleString('en-IN')} m` : t.maxAltitude ? `${t.maxAltitude.toLocaleString('en-IN')} ft` : '—';
      },
    },
    { label: 'Walk', value: (t) => summary(t)?.distance || '—' },
    { label: 'Best Months', value: (t) => summary(t)?.season || '—' },
    { label: 'Est. Budget', value: (t) => range(summary(t)?.budget) },
    { label: 'Route', value: (t) => [t.startPoint, t.endPoint && t.endPoint !== t.startPoint ? t.endPoint : null].filter(Boolean).join(' → ') || '—' },
  ];

  const handleRemoveInModal = (id: string) => {
    onRemove(id);
    if (treks.length <= 2) setOpen(false);
  };

  return (
    <>
      <div className="compare-tray" role="region" aria-label="Selected treks for comparison">
        <div className="compare-tray-chips">
          <Scale size={15} className="hidden md:block" style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
          {treks.map((t) => (
            <span key={t._id} className="compare-chip">
              <span>{t.name}</span>
              <button type="button" onClick={() => onRemove(t._id)} aria-label={`Remove ${t.name} from comparison`}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <div className="compare-tray-actions">
          <button type="button" className="ss-btn-ghost-sm" onClick={onClear}>Clear</button>
          <button
            type="button"
            className="ss-btn-primary"
            disabled={treks.length < 2}
            onClick={() => setOpen(true)}
          >
            Compare ({treks.length}/3)
          </button>
        </div>
      </div>

      {open && (
        <div
          className="ss-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Trek comparison"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="ss-modal-panel compare-modal">
            <div className="compare-modal-head">
              <div>
                <h2>Compare Treks</h2>
                <p>Budgets are per-person estimates excluding travel to the region.</p>
              </div>
              <button type="button" className="ss-icon-close" onClick={() => setOpen(false)} aria-label="Close comparison">
                <X size={18} />
              </button>
            </div>

            {/* Desktop table */}
            <div className="compare-table-wrap compare-desktop-only">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th scope="col">Detail</th>
                    {treks.map((t) => (
                      <th scope="col" key={t._id}>
                        <div className="compare-col-head">
                          <img src={t.thumb || getTrekImage(t.name, t.imageUrl)} alt="" />
                          <div>
                            <Link to={trekPath(t)} onClick={() => setOpen(false)}>{t.name}</Link>
                            <button type="button" onClick={() => handleRemoveInModal(t._id)}>Remove</button>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {treks.map((t) => (
                        <td key={t._id}>
                          {row.label === 'Difficulty' ? (
                            <span className="diff-inline">
                              <span className={`diff-dot diff-dot-${t.difficulty.toLowerCase()}`} aria-hidden="true" />
                              {t.difficulty}
                            </span>
                          ) : (
                            row.value(t)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Actions</th>
                    {treks.map((t) => (
                      <td key={t._id}>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'nowrap' }}>
                          <Link to={trekPath(t)} onClick={() => setOpen(false)} className="ss-btn-primary">View</Link>
                          <Link to={`/plan/${t.slug || t._id}`} onClick={() => setOpen(false)} className="ss-btn-ghost-sm">Plan</Link>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Mobile stacked-label side-by-side layout (fits all 2-3 treks without horizontal clipping) */}
            <div className="compare-mobile-only">
              <div
                className="compare-mobile-headers"
                style={{ gridTemplateColumns: `repeat(${treks.length}, minmax(0, 1fr))` }}
              >
                {treks.map((t) => (
                  <div key={t._id} className="compare-mobile-trek">
                    <div className="compare-mobile-thumb-wrap">
                      <img src={t.thumb || getTrekImage(t.name, t.imageUrl)} alt="" />
                      <button
                        type="button"
                        className="compare-mobile-remove"
                        onClick={() => handleRemoveInModal(t._id)}
                        aria-label={`Remove ${t.name}`}
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <Link to={trekPath(t)} onClick={() => setOpen(false)} className="compare-mobile-name">
                      {t.name}
                    </Link>
                  </div>
                ))}
              </div>

              <div className="compare-mobile-rows">
                {rows.map((row) => (
                  <div key={row.label} className="compare-mobile-row">
                    <div className="compare-mobile-label">{row.label}</div>
                    <div
                      className="compare-mobile-vals"
                      style={{ gridTemplateColumns: `repeat(${treks.length}, minmax(0, 1fr))` }}
                    >
                      {treks.map((t) => (
                        <div key={t._id} className="compare-mobile-val">
                          {row.label === 'Difficulty' ? (
                            <span className="diff-inline" style={{ fontSize: '12px' }}>
                              <span className={`diff-dot diff-dot-${t.difficulty.toLowerCase()}`} aria-hidden="true" />
                              {t.difficulty}
                            </span>
                          ) : (
                            row.value(t)
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div
                  className="compare-mobile-actions"
                  style={{ gridTemplateColumns: `repeat(${treks.length}, minmax(0, 1fr))` }}
                >
                  {treks.map((t) => (
                    <div key={t._id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <Link to={trekPath(t)} onClick={() => setOpen(false)} className="ss-btn-primary" style={{ padding: '8px 6px', fontSize: '10px' }}>
                        View
                      </Link>
                      <Link to={`/plan/${t.slug || t._id}`} onClick={() => setOpen(false)} className="ss-btn-ghost-sm" style={{ padding: '6px', fontSize: '10px' }}>
                        Plan
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
