import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Compass, FilterX, LayoutGrid, Map as MapIcon, MapPin } from 'lucide-react';
import TrekCard, { TrekCardSkeleton } from '../components/TrekCard';
import DiscoveryBar from '../components/DiscoveryBar';
import CompareTray from '../components/CompareTray';
import Footer from '../components/Footer';
import { useCatalogue } from '../hooks/useCatalogue';
import { useDebounce } from '../hooks/useDebounce';
import { inSeason, km, matches, summary, withinBudget, type Point } from '../lib/discovery';
import { getTrekImage } from '../lib/trekImages';
import type { Trek } from '../types';

const CatalogMap = lazy(() => import('../components/CatalogMap'));

const HERO_BG = '/hero-1600.webp';
const HERO_SRCSET = '/hero-800.webp 800w, /hero-1600.webp 1600w';
const PAGE_SIZE = 12;

const Home = () => {
  const { treks, setTreks, status, waking, reload } = useCatalogue();
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [durationFilter, setDurationFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [budgetFilter, setBudgetFilter] = useState('');
  const [sort, setSort] = useState('newest');
  const [coords, setCoords] = useState<Point | null>(null);
  const [loadingNearMe, setLoadingNearMe] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [view, setView] = useState<'grid' | 'map'>('grid');
  const [pageState, setPageState] = useState({ key: '', count: PAGE_SIZE });
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const debouncedSearch = useDebounce(search, 160);
  const filterKey = [debouncedSearch, difficulty, stateFilter, durationFilter, monthFilter, budgetFilter, sort, coords?.join(',')].join('|');
  const visibleCount = pageState.key === filterKey ? pageState.count : PAGE_SIZE;
  const setVisibleCount = (updater: number | ((prev: number) => number)) => {
    setPageState((prev) => {
      const current = prev.key === filterKey ? prev.count : PAGE_SIZE;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { key: filterKey, count: next };
    });
  };

  useEffect(() => {
    document.title = "SummitSphere — Discover India's Finest Treks";
  }, []);

  const states = useMemo(
    () => Array.from(new Set(treks.map((t) => t.state).filter(Boolean))).sort(),
    [treks],
  );

  const filtered = useMemo(() => {
    const budgetCap = budgetFilter ? Number(budgetFilter) : 0;
    const list = treks
      .filter((t) => {
        if (debouncedSearch && !matches(t, debouncedSearch)) return false;
        if (difficulty && t.difficulty !== difficulty) return false;
        if (stateFilter && t.state !== stateFilter) return false;
        if (durationFilter === 'short' && t.duration > 3) return false;
        if (durationFilter === 'medium' && (t.duration < 4 || t.duration > 7)) return false;
        if (durationFilter === 'long' && t.duration < 8) return false;
        if (monthFilter && !inSeason(summary(t)?.season, monthFilter)) return false;
        if (budgetCap && !withinBudget(t, budgetCap)) return false;
        return true;
      })
      .map((t) => (coords ? { ...t, dist: km(t.geometry?.coordinates, coords) } : t));

    const elev = (t: Trek) => summary(t)?.highPointM ? summary(t)!.highPointM! * 3.28084 : (t.maxAltitude || 0);
    const lowBudget = (t: Trek) => summary(t)?.budget?.[0] ?? Infinity;

    if (coords && sort === 'newest') {
      list.sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity));
    } else if (sort === 'alt-high') {
      list.sort((a, b) => elev(b) - elev(a));
    } else if (sort === 'alt-low') {
      list.sort((a, b) => elev(a) - elev(b));
    } else if (sort === 'budget-low') {
      list.sort((a, b) => lowBudget(a) - lowBudget(b));
    } else if (sort === 'dur-long') {
      list.sort((a, b) => b.duration - a.duration);
    } else if (sort === 'dur-short') {
      list.sort((a, b) => a.duration - b.duration);
    }

    return list;
  }, [treks, debouncedSearch, difficulty, stateFilter, durationFilter, monthFilter, budgetFilter, sort, coords]);

  const compareTreks = useMemo(
    () => compareIds.map((id) => treks.find((t) => t._id === id)).filter((t): t is Trek => Boolean(t)),
    [compareIds, treks],
  );

  const toggleCompare = (trek: Trek) => {
    setCompareIds((prev) => {
      if (prev.includes(trek._id)) return prev.filter((id) => id !== trek._id);
      if (prev.length >= 3) return prev;
      return [...prev, trek._id];
    });
  };

  const handleNearMe = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    setLoadingNearMe(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.longitude, pos.coords.latitude]);
        setLoadingNearMe(false);
      },
      () => {
        setGeoError('Location access denied. Enable location permissions to use Near Me.');
        setLoadingNearMe(false);
      },
    );
  };

  const clearFilters = () => {
    setSearch('');
    setDifficulty('');
    setStateFilter('');
    setDurationFilter('');
    setMonthFilter('');
    setBudgetFilter('');
    setCoords(null);
    setSort('newest');
    setGeoError(null);
  };

  const hasFilters = Boolean(
    search || difficulty || stateFilter || durationFilter || monthFilter || budgetFilter || coords || sort !== 'newest',
  );
  const shownTreks = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - shownTreks.length);

  return (
    <div style={{ minHeight: 'var(--page-height)', background: 'var(--bg-primary)', transition: 'background 0.3s ease' }}>
      <header className="home-hero">
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
          <img
            src={HERO_BG}
            srcSet={HERO_SRCSET}
            sizes="100vw"
            fetchPriority="high"
            decoding="async"
            alt="Himalayan peaks"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
          />
        </div>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.55) 60%, var(--bg-primary) 100%)' }} />

        <div className="home-hero-inner">
          <h1 className="home-hero-title">
            Find Your<br />Perfect Trail.
          </h1>

          <p className="home-hero-sub">
            Explore India on foot<span className="hidden min-[520px]:inline">, from the Western Ghats to the Himalayas</span>.
          </p>

          <DiscoveryBar
            states={states}
            search={search}
            setSearch={setSearch}
            difficulty={difficulty}
            setDifficulty={setDifficulty}
            stateFilter={stateFilter}
            setStateFilter={setStateFilter}
            durationFilter={durationFilter}
            setDurationFilter={setDurationFilter}
            monthFilter={monthFilter}
            setMonthFilter={setMonthFilter}
            budgetFilter={budgetFilter}
            setBudgetFilter={setBudgetFilter}
            onNearMe={handleNearMe}
            onClearNearMe={() => setCoords(null)}
            hasCoords={Boolean(coords)}
            loadingNearMe={loadingNearMe}
          />

          <div className="home-finder-strip">
            <Link to="/finder" className="home-finder-link">
              <Compass size={14} /> <span className="hidden min-[380px]:inline">Not sure where to go? </span>Try Trek Finder →
            </Link>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1400px', margin: '0 auto', padding: `40px var(--gutter) ${compareTreks.length ? '96px' : '0'}` }}>
        <div className="home-results-bar">
          <div>
            <h2 className="home-section-heading">
              {hasFilters ? 'Matching Treks' : 'All Treks'}
            </h2>
            <p className="home-section-meta">
              <MapPin size={12} style={{ color: 'var(--accent-green)' }} />
              {hasFilters ? 'Filters active' : `Across ${states.length || 18} Indian states & UTs`}
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="home-clear-inline">
                  Reset filters
                </button>
              )}
            </p>
          </div>

          <div className="home-controls-right">
            <div className="home-sort-wrap">
              <select
                aria-label="Sort treks"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="home-sort-select"
              >
                <option value="newest">Sort: Featured</option>
                <option value="alt-high">Elevation ↓</option>
                <option value="alt-low">Elevation ↑</option>
                <option value="budget-low">Est. Budget ↑</option>
                <option value="dur-long">Longest</option>
                <option value="dur-short">Shortest</option>
              </select>
              <ChevronDown size={13} className="home-sort-chevron" aria-hidden="true" />
            </div>

            <div className="view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                aria-pressed={view === 'grid'}
                className={view === 'grid' ? 'active' : ''}
                onClick={() => setView('grid')}
              >
                <LayoutGrid size={14} /> Cards
              </button>
              <button
                type="button"
                aria-pressed={view === 'map'}
                className={view === 'map' ? 'active' : ''}
                onClick={() => setView('map')}
              >
                <MapIcon size={14} /> Map
              </button>
            </div>

            <div className="home-count-box">
              <strong>{filtered.length}</strong>
              <span>{filtered.length === 1 ? 'Trek' : 'Treks'}</span>
            </div>
          </div>
        </div>

        {geoError && (
          <div className="ss-alert-error" style={{ marginBottom: '22px' }}>
            {geoError}
          </div>
        )}

        {status === 'loading' && waking && (
          <div className="ss-notice-banner" style={{ marginBottom: '22px' }}>
            <span>Server is waking up. First load can take a few seconds...</span>
          </div>
        )}

        {status === 'error' && (
          <div className="ss-alert-error" style={{ marginBottom: '22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <span>Could not reach the server. It may still be waking up.</span>
            <button type="button" onClick={reload} className="ss-btn-ghost-sm">
              Try Again
            </button>
          </div>
        )}

        {status === 'loading' ? (
          <div className="trek-grid">
            {[...Array(6)].map((_, i) => <TrekCardSkeleton key={i} />)}
          </div>
        ) : view === 'map' ? (
          <Suspense fallback={<div className="shimmer" style={{ height: '500px', borderRadius: '18px' }} />}>
            <CatalogMap treks={filtered} />
          </Suspense>
        ) : filtered.length > 0 ? (
          <>
            <div className="trek-grid">
              {shownTreks.map((trek, idx) => (
                <TrekCard
                  key={trek._id}
                  priority={idx < 4}
                  trek={{ ...trek, imageUrl: getTrekImage(trek.name, trek.imageUrl) }}
                  comparing={compareIds.includes(trek._id)}
                  compareDisabled={compareIds.length >= 3}
                  onToggleCompare={toggleCompare}
                  onDeleted={(deletedId) => {
                    setTreks((prev) => prev.filter((t) => t._id !== deletedId));
                    setCompareIds((prev) => prev.filter((id) => id !== deletedId));
                  }}
                />
              ))}
            </div>

            {remaining > 0 && (
              <div className="home-pagination">
                <p className="ss-muted-note">
                  Showing {shownTreks.length} of {filtered.length} treks
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ss-btn-primary"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  >
                    Load {Math.min(PAGE_SIZE, remaining)} More
                  </button>
                  <button
                    type="button"
                    className="ss-btn-ghost"
                    onClick={() => setVisibleCount(filtered.length)}
                  >
                    Show All ({filtered.length})
                  </button>
                </div>
              </div>
            )}
          </>
        ) : status === 'error' ? null : (
          <div className="ss-empty-box">
            <FilterX size={40} style={{ margin: '0 auto 14px', color: 'var(--border-primary)' }} />
            <h3>No treks match these filters</h3>
            <p>Try broadening your travel month, budget, or search term—or let the Trek Finder match one for you.</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" onClick={clearFilters} className="ss-btn-primary">
                Clear All Filters
              </button>
              <Link to="/finder" className="ss-btn-ghost">Open Trek Finder</Link>
            </div>
          </div>
        )}
      </main>

      <CompareTray
        treks={compareTreks}
        onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
        onClear={() => setCompareIds([])}
      />

      <Footer />
    </div>
  );
};

export default Home;
