import { useRef, useState, useEffect } from 'react';
import { Search, MapPin, Loader2, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { months } from '../lib/discovery';

interface SelectOption {
  label: string;
  value: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  placeholder: string;
  alignRight?: boolean;
}

const CustomSelect = ({ value, onChange, options, placeholder, alignRight = false }: CustomSelectProps) => {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, []);

  const selected = options.find((o) => o.value === value);
  const label = selected ? selected.label : placeholder;

  return (
    <div ref={ref} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        onClick={() => {
          if (!open && ref.current) {
            const rect = ref.current.getBoundingClientRect();
            setOpenUp(window.innerHeight - rect.bottom < 240);
          }
          setOpen((o) => !o);
        }}
        className="discovery-select-btn"
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
        <ChevronDown size={13} style={{ flexShrink: 0, transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }} />
      </button>

      {open && (
        <div
          className={`discovery-dropdown ${alignRight ? 'discovery-dropdown-right' : ''}`}
          style={openUp ? { bottom: 'calc(100% + 4px)', top: 'auto' } : { top: 'calc(100% + 4px)', bottom: 'auto' }}
        >
          {options.map((opt, i) => (
            <button
              key={opt.value}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onChange(opt.value);
                setOpen(false);
              }}
              className={`discovery-dropdown-opt ${opt.value === value ? 'active' : ''}`}
              style={{ borderTop: i > 0 ? '1px solid var(--border-light)' : 'none' }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface DesktopSelectProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
}

const DesktopSelect = ({ label, value, onChange, options }: DesktopSelectProps) => (
  <div className="desktop-select-wrap">
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="desktop-select">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
    <ChevronDown size={13} className="desktop-select-chevron" aria-hidden="true" />
  </div>
);

interface DiscoveryBarProps {
  states: string[];
  search: string;
  setSearch: (v: string) => void;
  difficulty: string;
  setDifficulty: (v: string) => void;
  stateFilter: string;
  setStateFilter: (v: string) => void;
  durationFilter: string;
  setDurationFilter: (v: string) => void;
  monthFilter: string;
  setMonthFilter: (v: string) => void;
  budgetFilter: string;
  setBudgetFilter: (v: string) => void;
  onNearMe: () => void;
  onClearNearMe?: () => void;
  hasCoords?: boolean;
  loadingNearMe: boolean;
}

const BUDGET_CHOICES: SelectOption[] = [
  { label: 'Any Est. Budget', value: '' },
  { label: 'Est. ≤ ₹2,000', value: '2000' },
  { label: 'Est. ≤ ₹5,000', value: '5000' },
  { label: 'Est. ≤ ₹10,000', value: '10000' },
  { label: 'Est. ≤ ₹15,000', value: '15000' },
  { label: 'Est. ≤ ₹25,000', value: '25000' },
];

const DURATIONS: SelectOption[] = [
  { label: 'Any Duration', value: '' },
  { label: 'Short (1–3 Days)', value: 'short' },
  { label: 'Medium (4–7 Days)', value: 'medium' },
  { label: 'Long (8+ Days)', value: 'long' },
];

const LEVEL_OPTIONS: SelectOption[] = [
  { label: 'All Levels', value: '' },
  { label: 'Easy', value: 'Easy' },
  { label: 'Moderate', value: 'Moderate' },
  { label: 'Hard', value: 'Hard' },
];

const MONTH_OPTIONS: SelectOption[] = [
  { label: 'Any Month', value: '' },
  ...months.map((m) => ({ label: `Best in ${m}`, value: m })),
];

const DiscoveryBar = ({
  states,
  search,
  setSearch,
  difficulty,
  setDifficulty,
  stateFilter,
  setStateFilter,
  durationFilter,
  setDurationFilter,
  monthFilter,
  setMonthFilter,
  budgetFilter,
  setBudgetFilter,
  onNearMe,
  onClearNearMe,
  hasCoords = false,
  loadingNearMe,
}: DiscoveryBarProps) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const stateOptions: SelectOption[] = [{ label: 'All States', value: '' }, ...states.map((s) => ({ label: s, value: s }))];
  const extraCount = [difficulty, durationFilter, budgetFilter].filter(Boolean).length;

  return (
    <div style={{ width: '100%', maxWidth: '820px', margin: '0 auto' }}>
      <div className="discovery-shell">
        <div className="discovery-search-row">
          <Search size={18} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
          <input
            type="text"
            aria-label="Search treks"
            placeholder="Search treks or states…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="discovery-search-input"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="discovery-clear-btn"
            >
              ✕
            </button>
          )}
        </div>

        <div className="discovery-filters">
          <DesktopSelect label="Filter by state" value={stateFilter} onChange={setStateFilter} options={stateOptions} />
          <DesktopSelect label="Filter by travel month" value={monthFilter} onChange={setMonthFilter} options={MONTH_OPTIONS} />

          <div className="mobile-select"><CustomSelect value={stateFilter} onChange={setStateFilter} options={stateOptions} placeholder="States" /></div>
          <div className="mobile-select"><CustomSelect value={monthFilter} onChange={setMonthFilter} options={MONTH_OPTIONS} placeholder="Month" alignRight /></div>

          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
            className={`discovery-more-btn ${moreOpen || extraCount > 0 ? 'active' : ''}`}
          >
            <SlidersHorizontal size={13} />
            <span>Filters</span>
            {extraCount > 0 && <span className="discovery-badge-count">{extraCount}</span>}
          </button>

          <button
            type="button"
            onClick={hasCoords && onClearNearMe ? onClearNearMe : onNearMe}
            disabled={loadingNearMe}
            className="near-me-btn"
            style={{
              background: hasCoords ? 'var(--text-primary)' : 'var(--accent-green)',
              color: hasCoords ? 'var(--bg-primary)' : 'var(--accent-green-fg)',
              opacity: loadingNearMe ? 0.7 : 1,
            }}
          >
            {loadingNearMe ? (
              <Loader2 size={13} style={{ animation: 'spin 0.9s linear infinite' }} />
            ) : hasCoords ? (
              <X size={13} />
            ) : (
              <MapPin size={13} />
            )}
            {hasCoords ? 'Near Me ✓' : 'Near Me'}
          </button>
        </div>

        {moreOpen && (
          <div className="discovery-extra-drawer">
            <div className="discovery-extra-grid">
              <DesktopSelect label="Filter by difficulty" value={difficulty} onChange={setDifficulty} options={LEVEL_OPTIONS} />
              <DesktopSelect label="Filter by duration" value={durationFilter} onChange={setDurationFilter} options={DURATIONS} />
              <DesktopSelect label="Filter by estimated budget" value={budgetFilter} onChange={setBudgetFilter} options={BUDGET_CHOICES} />

              <div className="mobile-select"><CustomSelect value={difficulty} onChange={setDifficulty} options={LEVEL_OPTIONS} placeholder="All Levels" /></div>
              <div className="mobile-select"><CustomSelect value={durationFilter} onChange={setDurationFilter} options={DURATIONS} placeholder="Any Duration" /></div>
              <div className="mobile-select"><CustomSelect value={budgetFilter} onChange={setBudgetFilter} options={BUDGET_CHOICES} placeholder="Any Est. Budget" /></div>
            </div>
            <p className="discovery-budget-note">
              Budgets are per-person estimates excluding travel to the region.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DiscoveryBar;
