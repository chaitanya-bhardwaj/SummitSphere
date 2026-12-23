import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { ItineraryDay } from '../types';

type Profile = { kind: 'pin' | 'track' | 'waypoints'; partial: boolean; samples: { km: number; metres: number }[] };

interface ElevationProps {
  id: string;
  lines?: [number, number][][];
  itinerary?: Array<ItineraryDay | string>;
  coordinates?: [number, number];
}

const DEGREES = 180 / Math.PI;

function lineDistances(line: [number, number][]) {
  const km = [0];
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1];
    const [u, v] = line[i];
    const dx = (u - x) * Math.cos(((y + v) / 2) / DEGREES);
    km.push(km[i - 1] + 111.195 * Math.hypot(dx, v - y));
  }
  return km;
}

function sampleProfilePoints(lines: [number, number][][]) {
  const sections = lines.filter((l) => l.length > 0).map((line) => ({ line, km: lineDistances(line) }));
  const { line, km } = sections.sort((a, b) => b.km[b.km.length - 1] - a.km[a.km.length - 1])[0];
  const length = km[km.length - 1];
  const points: { coordinates: [number, number]; km: number }[] = [];
  let i = 0;
  for (let n = 0; n < 80; n++) {
    while (i < line.length - 1 && km[i] < (n / 79) * length) i++;
    if (km[i] !== points[points.length - 1]?.km) points.push({ coordinates: line[i], km: km[i] });
  }
  return points;
}

async function fetchDirectElevation(
  { lines, itinerary, coordinates }: Omit<ElevationProps, 'id'>,
  signal: AbortSignal,
): Promise<Profile> {
  const waypoints = (itinerary ?? []).filter(
    (day): day is ItineraryDay => typeof day !== 'string' && Array.isArray(day.coordinates) && day.coordinates.length === 2,
  );
  const points = lines?.length
    ? sampleProfilePoints(lines)
    : waypoints.length > 1
      ? waypoints.slice(0, 80).map((day, i) => ({ km: i, coordinates: day.coordinates }))
      : coordinates?.length === 2
        ? [{ km: 0, coordinates }]
        : [];
  if (!points.length) throw Error('No coordinates');

  const query = new URLSearchParams({
    latitude: points.map((p) => p.coordinates[1]).join(','),
    longitude: points.map((p) => p.coordinates[0]).join(','),
  });
  const res = await fetch('https://api.open-meteo.com/v1/elevation?' + query, { signal });
  if (!res.ok) throw Error('No elevation');
  const { elevation } = await res.json();
  if (elevation?.length !== points.length || !elevation.every(Number.isFinite)) throw Error('No elevation');
  return {
    kind: lines?.length ? 'track' : points.length > 1 ? 'waypoints' : 'pin',
    partial: (lines?.length ?? 0) > 1,
    samples: points.map(({ km }, i) => ({ km, metres: elevation[i] })),
  };
}

export default function Elevation({ id, lines, itinerary, coordinates }: ElevationProps) {
  const [profile, setProfile] = useState<Profile | null>();
  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch<Profile>('/api/treks/' + id + '/elevation', { signal: ctrl.signal })
      .catch(() => {
        if (ctrl.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        return fetchDirectElevation({ lines, itinerary, coordinates }, ctrl.signal);
      })
      .then((data) => {
        if (!ctrl.signal.aborted) setProfile(data);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setProfile(null);
      });
    return () => ctrl.abort();
  }, [id, lines, itinerary, coordinates]);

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
