import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L, { type LatLngTuple } from 'leaflet';
import 'leaflet/dist/leaflet.css';

import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import type { ItineraryDay } from '../types';

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

const LAYERS = {
  topo: {
    label: 'Topo',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, Garmin, USGS, OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
  },
} as const;

const MapRecenter = ({ points }: { points: LatLngTuple[] }) => {
  const map = useMap();
  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [points, map]);
  return null;
};

interface TrekMapProps {
  itinerary?: Array<ItineraryDay | string>;
  center?: LatLngTuple;
  lines?: [number, number][][];
}

const TrekMap = ({ itinerary, lines, center }: TrekMapProps) => {
  const [layer, setLayer] = useState<'topo' | 'satellite'>('topo');

  const markerDays = useMemo(() => {
    const safeItinerary = Array.isArray(itinerary) ? itinerary : [];
    return safeItinerary
      .filter(
        (day): day is ItineraryDay =>
          typeof day === 'object' &&
          day !== null &&
          Array.isArray(day.coordinates) &&
          day.coordinates.length === 2 &&
          Number.isFinite(day.coordinates[0]) &&
          Number.isFinite(day.coordinates[1]),
      )
      .map((day) => {
        const [lon, lat] = day.coordinates;
        return {
          ...day,
          leafletCoords: [lat, lon] as LatLngTuple,
        };
      });
  }, [itinerary]);

  const pathCoordinates = useMemo(() => markerDays.map((day) => day.leafletCoords), [markerDays]);

  const tracks = useMemo(() => lines?.map((line) => line.map(([x, y]): LatLngTuple => [y, x])) ?? [], [lines]);
  const bounds = useMemo(() => [...tracks.flat(), ...pathCoordinates, ...(center ? [center] : [])], [tracks, pathCoordinates, center]);
  if (!bounds.length) return <p>No location available.</p>;

  const activeLayer = LAYERS[layer];
  const lineColor = layer === 'satellite' ? '#74c69d' : '#146345';

  return (
    <div
      className="catalog-map-topo"
      style={{
        width: '100%',
        height: 'clamp(320px, 45vh, 480px)',
        borderRadius: '16px',
        overflow: 'hidden',
        border: '1px solid var(--border-light)',
        boxShadow: 'var(--shadow-md)',
        position: 'relative',
        zIndex: 0,
      }}
    >
      <div className="catalog-map-regions" role="group" aria-label="Map layer">
        {(['topo', 'satellite'] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={layer === key}
            onClick={() => setLayer(key)}
            style={layer === key ? { background: 'var(--accent-green)', color: 'var(--accent-green-fg)', borderColor: 'var(--accent-green)' } : undefined}
          >
            {LAYERS[key].label}
          </button>
        ))}
      </div>

      <MapContainer
        center={bounds[0]}
        zoom={12}
        zoomSnap={0.5}
        zoomDelta={0.5}
        scrollWheelZoom={true}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          key={layer}
          attribution={activeLayer.attribution}
          url={activeLayer.url}
          maxZoom={17}
        />

        <MapRecenter points={bounds} />
        {center && !markerDays.length && <Marker position={center}><Popup autoPanPadding={[20, 48]}>Trailhead / forecast pin</Popup></Marker>}
        {tracks.length > 0 && <Polyline positions={tracks} pathOptions={{ color: lineColor, weight: 4 }} />}

        {markerDays.map((day, idx) => (
          <Marker key={idx} position={day.leafletCoords}>
            <Popup autoPanPadding={[20, 48]}>
              <div style={{ fontFamily: 'Syne, sans-serif', padding: '4px' }}>
                <p style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--accent-green)', fontWeight: 700, marginBottom: '4px' }}>
                  Day {day.day}
                </p>
                <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{day.title}</p>
              </div>
            </Popup>
          </Marker>
        ))}

        {!tracks.length && pathCoordinates.length > 1 && (
          <Polyline
            positions={pathCoordinates}
            pathOptions={{
              color: lineColor,
              weight: 4,
              dashArray: '8, 12',
              lineCap: 'round',
            }}
          />
        )}
      </MapContainer>
    </div>
  );
};

export default TrekMap;
