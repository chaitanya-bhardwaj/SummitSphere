import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Compass, Mountain } from 'lucide-react';
import { useCatalogue } from '../hooks/useCatalogue';
import { apiFetch, ApiError } from '../lib/api';
import { trekPath } from '../lib/discovery';
import { addDays, formatShortDate } from '../lib/packing';
import PageLoader from '../components/PageLoader';

interface SharedTripData {
  name: string;
  trekId: string;
  start: string;
  days: string[];
}

export default function SharedTrip() {
  const { key } = useParams<{ key: string }>();
  const { treks } = useCatalogue();
  const [trip, setTrip] = useState<SharedTripData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    apiFetch<SharedTripData>(`/api/trips/shared/${key}`, { signal: ctrl.signal })
      .then((data) => {
        if (ctrl.signal.aborted) return;
        setTrip(data);
        setError(null);
        document.title = `${data.name} Itinerary — SummitSphere`;
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) setError(err instanceof ApiError ? err.message : 'This shared itinerary is unavailable.');
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [key]);

  if (loading) return <PageLoader />;

  if (error || !trip) {
    return (
      <div className="page-shell">
        <div className="page-container-md">
          <div className="ss-empty-box">
            <Compass size={38} style={{ color: 'var(--border-primary)', margin: '0 auto 12px' }} />
            <h3>Shared itinerary unavailable</h3>
            <p>{error || 'The link may have been revoked by its owner.'}</p>
            <Link to="/" className="ss-btn-primary">Explore Treks</Link>
          </div>
        </div>
      </div>
    );
  }

  const endDate = addDays(trip.start, Math.max(0, trip.days.length - 1));
  const matchedTrek = treks.find((t) => t._id === trip.trekId);
  const guideLink = matchedTrek ? trekPath(matchedTrek) : `/trek/${trip.trekId}`;
  const planLink = `/plan/${matchedTrek?.slug || trip.trekId}`;

  return (
    <div className="page-shell">
      <div className="page-container-md">
        <div className="ss-card" style={{ padding: 'clamp(22px, 4vw, 36px)' }}>
          <span className="ss-pill-green" style={{ marginBottom: '12px' }}>Shared Itinerary</span>
          <h1 className="page-title" style={{ marginBottom: '8px' }}>{trip.name}</h1>
          <p className="page-subtitle" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '26px' }}>
            <Calendar size={15} /> {formatShortDate(trip.start)} – {formatShortDate(endDate)} · {trip.days.length} {trip.days.length === 1 ? 'day' : 'days'}
          </p>

          <ol className="shared-days-list">
            {trip.days.map((step, i) => (
              <li key={i}>
                <div className="shared-day-num">
                  <strong>Day {i + 1}</strong>
                  <span>{formatShortDate(addDays(trip.start, i)).replace(/ \d{4}$/, '')}</span>
                </div>
                <p>{step}</p>
              </li>
            ))}
          </ol>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '28px', paddingTop: '20px', borderTop: '1px solid var(--border-light)' }}>
            <Link to={guideLink} className="ss-btn-primary" style={{ flex: '1 1 180px' }}>
              <Mountain size={15} /> View Full Trek Guide
            </Link>
            <Link to={planLink} className="ss-btn-ghost" style={{ flex: '1 1 180px' }}>
              Plan Your Own Copy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
