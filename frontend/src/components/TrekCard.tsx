import { type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Mountain, MapPin, Navigation, Trash2, Scale, Check } from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { duration, summary, trekPath } from '../lib/discovery';
import { FALLBACK_TREK_IMAGE } from '../lib/trekImages';
import type { Trek } from '../types';

export const TrekCardSkeleton = () => (
  <div className="ss-card" style={{ borderRadius: '18px', overflow: 'hidden' }}>
    <div className="shimmer" style={{ height: '210px', width: '100%' }} />
    <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="shimmer" style={{ height: '22px', borderRadius: '6px', width: '72%' }} />
      <div className="shimmer" style={{ height: '14px', borderRadius: '6px', width: '42%' }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', padding: '12px 0', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)' }}>
        <div className="shimmer" style={{ height: '32px', borderRadius: '8px' }} />
        <div className="shimmer" style={{ height: '32px', borderRadius: '8px' }} />
      </div>
      <div className="shimmer" style={{ height: '40px', borderRadius: '10px' }} />
    </div>
  </div>
);

interface TrekCardProps {
  trek: Trek;
  priority?: boolean;
  onDeleted?: (id: string) => void;
  comparing?: boolean;
  compareDisabled?: boolean;
  onToggleCompare?: (trek: Trek) => void;
}

const TrekCard = ({ trek, priority = false, onDeleted, comparing = false, compareDisabled = false, onToggleCompare }: TrekCardProps) => {
  const { user } = useAuthContext();
  const isAdmin = user?.role === 'admin';

  const path = trekPath(trek);
  const facts = summary(trek);
  const cardImg = trek.thumb || trek.imageUrl || FALLBACK_TREK_IMAGE;
  const elevationValue = facts?.highPointM
    ? `${facts.highPointM.toLocaleString('en-IN')} m`
    : `${trek.maxAltitude?.toLocaleString('en-IN') ?? '—'} ft`;

  const handleAdminDelete = async (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!user || !window.confirm(`Delete "${trek.name}" permanently?`)) return;
    try {
      await apiFetch(`/api/treks/${trek._id}`, { method: 'DELETE', token: user.token });
      if (onDeleted) {
        onDeleted(trek._id);
      } else {
        window.location.reload();
      }
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'Failed to delete trek.');
    }
  };

  return (
    <article className={`trek-card ss-card ${comparing ? 'trek-card-comparing' : ''}`}>
      {isAdmin && (
        <button
          type="button"
          onClick={handleAdminDelete}
          aria-label={`Delete ${trek.name}`}
          className="trek-card-admin-del"
        >
          <Trash2 size={15} />
        </button>
      )}

      <Link to={path} className="trek-card-media">
        <img
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          width={960}
          height={640}
          src={cardImg}
          alt={trek.name}
          onError={(e) => {
            if (e.currentTarget.src !== (trek.imageUrl || FALLBACK_TREK_IMAGE) && trek.imageUrl && e.currentTarget.src.endsWith('.webp')) {
              e.currentTarget.src = trek.imageUrl;
            } else if (e.currentTarget.src !== FALLBACK_TREK_IMAGE) {
              e.currentTarget.src = FALLBACK_TREK_IMAGE;
            }
          }}
          className="trek-card-img"
          referrerPolicy="no-referrer"
        />
        {typeof trek.dist === 'number' && Number.isFinite(trek.dist) && (
          <>
            <div className="trek-card-scrim" />
            <div className="trek-card-badges">
              <span className="trek-card-dist">
                <Navigation size={10} /> {trek.dist.toLocaleString('en-IN')} km away
              </span>
            </div>
          </>
        )}
      </Link>

      <div className="trek-card-body">
        <div>
          <h3 className="trek-card-title">
            <Link to={path}>{trek.name}</Link>
          </h3>
          <p className="trek-card-state">
            <MapPin size={11} style={{ color: 'var(--accent-green)', flexShrink: 0 }} /> {trek.state}
          </p>
        </div>

        <div className="trek-card-meta">
          <span><Clock size={13} /> {duration(trek)}</span>
          <span className="trek-card-meta-dot" aria-hidden="true">·</span>
          <span><Mountain size={13} /> {elevationValue}</span>
          <span className="trek-card-meta-dot" aria-hidden="true">·</span>
          <span className="diff-inline">
            <span className={`diff-dot diff-dot-${trek.difficulty.toLowerCase()}`} aria-hidden="true" />
            {trek.difficulty}
          </span>
        </div>

        <div className="trek-card-footer">
          <Link to={path} className="trek-card-cta">
            View Trail →
          </Link>
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(trek)}
              disabled={compareDisabled && !comparing}
              aria-pressed={comparing}
              title={comparing ? 'Remove from comparison' : compareDisabled ? 'Compare up to 3 treks' : 'Compare trek'}
              className={`trek-card-compare-btn ${comparing ? 'active' : ''}`}
            >
              {comparing ? <Check size={14} /> : <Scale size={14} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default TrekCard;
