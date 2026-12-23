import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

type Profile = { kind: 'pin' | 'track' | 'waypoints'; partial: boolean; samples: { km: number; metres: number }[] };

export default function Elevation({ id }: { id: string }) {
  const [profile, setProfile] = useState<Profile | null>();
  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch<Profile>('/api/treks/' + id + '/elevation', { signal: ctrl.signal })
      .then(setProfile)
      .catch(() => {
        if (!ctrl.signal.aborted) setProfile(null);
      });
    return () => ctrl.abort();
  }, [id]);

  if (!profile) {
    return <p className="trail-note">{profile === null ? 'Terrain data unavailable.' : 'Loading elevation…'}</p>;
  }

  const { samples, partial, kind } = profile;
  const heights = samples.map((point) => point.metres);
  const min = Math.min(...heights);
  const max = Math.max(...heights);
  const length = samples[samples.length - 1].km;
  const gain = heights.reduce((sum, h, i) => sum + (i ? Math.max(0, h - heights[i - 1]) : 0), 0);

  // Enforce a sensible vertical floor (100 m) so tiny DEM fluctuations don't look like sheer cliffs
  const span = Math.max(max - min, 100);
  const padY = (span - (max - min)) / 2;
  const yMin = min - padY;

  const points = samples
    .map(({ km, metres }) =>
      [300 * (km / (length || 1)), 84 - 72 * ((metres - yMin) / span)].map((n) => n.toFixed(1)).join(','),
    )
    .join(' ');

  return (
    <section style={{ marginTop: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
        <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
          {!length ? `Elevation · ${min.toLocaleString('en-IN')} m` : 'Elevation profile'}
        </strong>
        {length > 0 && (
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
            {min.toLocaleString('en-IN')}–{max.toLocaleString('en-IN')} m
          </span>
        )}
      </div>
      {length > 0 && (
        <>
          <svg
            viewBox="0 0 300 94"
            role="img"
            aria-label={`Elevation from ${min} to ${max} metres`}
            style={{ width: '100%', marginBlock: 8, display: 'block' }}
          >
            <line x1="0" y1="12" x2="300" y2="12" stroke="var(--border-light)" strokeDasharray="3 3" strokeWidth="0.8" />
            <line x1="0" y1="48" x2="300" y2="48" stroke="var(--border-light)" strokeDasharray="3 3" strokeWidth="0.8" />
            <line x1="0" y1="84" x2="300" y2="84" stroke="var(--border-primary)" strokeWidth="0.8" />
            <polygon points={`0,84 ${points} 300,84`} fill="var(--accent-green-bg)" />
            <polyline fill="none" stroke="var(--accent-green)" strokeWidth="2" points={points} />
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '6px' }}>
            <span>0 km</span>
            <span>~{gain.toLocaleString('en-IN')} m ascent</span>
            <span>{length.toFixed(1)} km</span>
          </div>
          <p className="trail-note" style={{ marginTop: 0 }}>
            {kind === 'waypoints'
              ? 'Based on plotted itinerary stops'
              : `Mapped ${partial ? 'longest section' : 'route track'} · ${length.toFixed(1)} km`}
          </p>
        </>
      )}
    </section>
  );
}
