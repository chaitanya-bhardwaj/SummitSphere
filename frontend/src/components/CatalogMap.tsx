import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { duration, range, summary, trekPath } from '../lib/discovery';
import type { Trek } from '../types';

const DIFF_COLOR: Record<string, string> = {
  Easy: '#2d6a4f',
  Moderate: '#c77b2a',
  Hard: '#c0392b',
};

const INDIA_BOUNDS: L.LatLngBoundsExpression = [[4.5, 65.5], [38.5, 99.5]];

const REGIONS: { label: string; bounds: L.LatLngBoundsExpression }[] = [
  { label: 'All India', bounds: [[7.8, 68.5], [35.8, 96.8]] },
  { label: 'Himalayas', bounds: [[29.2, 74.0], [35.5, 81.2]] },
  { label: 'East & NE', bounds: [[23.2, 87.6], [28.6, 95.8]] },
  { label: 'Western Ghats', bounds: [[8.4, 72.8], [19.9, 78.2]] },
];

const ESRI_TOPO_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

function FitBounds({ points, mapRef }: { points: [number, number][]; mapRef: React.MutableRefObject<L.Map | null> }) {
  const map = useMap();
  useEffect(() => {
    mapRef.current = map;
    return () => { mapRef.current = null; };
  }, [map, mapRef]);

  useEffect(() => {
    if (!points.length) {
      map.fitBounds(REGIONS[0].bounds, { padding: [20, 20] });
      return;
    }
    if (points.length === 1) {
      map.setView(points[0], 11);
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 11 });
  }, [map, points]);
  return null;
}

export default function CatalogMap({ treks }: { treks: Trek[] }) {
  const mapRef = useRef<L.Map | null>(null);
  const mapped = useMemo(
    () => treks.filter((t) => t.geometry?.coordinates?.length === 2),
    [treks],
  );

  const points = useMemo<[number, number][]>(
    () => mapped.map((t) => [t.geometry!.coordinates[1], t.geometry!.coordinates[0]]),
    [mapped],
  );

  const jumpTo = (bounds: L.LatLngBoundsExpression) => {
    mapRef.current?.flyToBounds(bounds, { padding: [20, 20], duration: 0.6 });
  };

  return (
    <div className="catalog-map-wrap catalog-map-topo">
      <div className="catalog-map-legend" aria-label="Difficulty legend">
        <span><i style={{ background: DIFF_COLOR.Easy }} /> Easy</span>
        <span><i style={{ background: DIFF_COLOR.Moderate }} /> Moderate</span>
        <span><i style={{ background: DIFF_COLOR.Hard }} /> Hard</span>
        <span className="catalog-map-hint">Scroll to zoom · Click a pin for details</span>
        <span className="catalog-map-count">{mapped.length} mapped</span>
      </div>

      <div className="catalog-map-regions-bar" role="group" aria-label="Jump to region">
        {REGIONS.map((r) => (
          <button key={r.label} type="button" onClick={() => jumpTo(r.bounds)}>
            {r.label}
          </button>
        ))}
      </div>

      <MapContainer
        center={[22.2, 79.2]}
        zoom={5}
        minZoom={4.5}
        maxZoom={16}
        zoomSnap={0.5}
        zoomDelta={0.5}
        maxBounds={INDIA_BOUNDS}
        maxBoundsViscosity={0.85}
        scrollWheelZoom={true}
        style={{ height: 'clamp(420px, 64vh, 640px)', width: '100%', zIndex: 1 }}
      >
        <TileLayer
          attribution='Tiles &copy; Esri &mdash; Esri, Garmin, USGS, OpenStreetMap contributors'
          url={ESRI_TOPO_URL}
          maxZoom={17}
        />
        <FitBounds points={points} mapRef={mapRef} />
        {mapped.map((trek) => {
          const [lng, lat] = trek.geometry!.coordinates;
          const color = DIFF_COLOR[trek.difficulty] || '#2d6a4f';
          const facts = summary(trek);
          return (
            <CircleMarker
              key={trek._id}
              center={[lat, lng]}
              radius={7.5}
              pathOptions={{ color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 0.95 }}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
                <strong>{trek.name}</strong> · {trek.state}
              </Tooltip>
              <Popup autoPanPadding={[20, 20]}>
                <div className="map-popup-card">
                  <div className="map-popup-meta">{trek.state} · {trek.difficulty}</div>
                  <strong className="map-popup-title">{trek.name}</strong>
                  <div className="map-popup-facts">
                    <span>{duration(trek)}</span>
                    {facts?.season && <span>· {facts.season}</span>}
                  </div>
                  {facts?.budget?.length === 2 && (
                    <div className="map-popup-budget">Est. {range(facts.budget)} / person</div>
                  )}
                  <Link to={trekPath(trek)} className="map-popup-link">Open Trek Guide →</Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
