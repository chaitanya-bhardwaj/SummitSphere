import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

const NotFound = () => {
  useEffect(() => {
    document.title = 'Trail Not Found — SummitSphere';
  }, []);

  return (
    <div style={{ minHeight: 'var(--page-height)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center', background: 'var(--bg-primary)' }}>
      <div style={{ width: '64px', height: '64px', borderRadius: '18px', background: 'var(--accent-green-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
        <Compass size={30} style={{ color: 'var(--accent-green)' }} />
      </div>
      <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--accent-green)', marginBottom: '8px' }}>
        404 · Off Trail
      </p>
      <h1 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: 'clamp(30px, 5vw, 44px)', color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: '10px' }}>
        Trail Not Found
      </h1>
      <p style={{ fontSize: '14px', color: 'var(--text-muted)', maxWidth: '400px', lineHeight: 1.6, marginBottom: '24px' }}>
        The route you're looking for doesn't exist or has been moved. Head back home to explore treks across India.
      </p>
      <Link
        to="/"
        className="ss-btn-primary"
        style={{ padding: '12px 26px' }}
      >
        Back to Home
      </Link>
    </div>
  );
};

export default NotFound;
