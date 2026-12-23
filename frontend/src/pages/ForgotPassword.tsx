import { useState, useEffect, type FormEvent } from 'react';
import { AlertCircle, Mail, Loader2, ArrowLeft, KeyRound, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch, ApiError } from '../lib/api';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Reset Password — SummitSphere';
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setMessage('');
    try {
      const data = await apiFetch<{ message: string }>('/api/user/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: 'var(--page-height)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', padding: '24px', transition: 'background 0.3s ease' }}>
      <div style={{ width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '36px' }}>
          <div style={{ width: '64px', height: '64px', background: 'var(--bg-secondary)', border: '2px solid var(--border-primary)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <KeyRound size={26} style={{ color: 'var(--accent-green)' }} />
          </div>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '30px', color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: '6px' }}>
            Reset Password
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>We'll send a recovery link to your email</p>
        </div>

        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '20px', padding: 'clamp(16px, 4vw, 32px)', boxShadow: 'var(--shadow-md)' }}>
          {!message ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label htmlFor="forgot-email" style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  Email Address
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)', pointerEvents: 'none' }} />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ width: '100%', paddingLeft: '42px', paddingRight: '16px', paddingTop: '13px', paddingBottom: '13px', background: 'var(--bg-input)', border: '2px solid var(--border-primary)', borderRadius: '12px', fontFamily: 'Syne, sans-serif', fontWeight: 500, fontSize: '14px', color: 'var(--text-primary)' }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-green)'; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
                  />
                </div>
              </div>

              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'var(--accent-rose-bg)', borderRadius: '10px', border: '1px solid var(--accent-rose)', fontSize: '12px', fontWeight: 600, color: 'var(--accent-rose)' }}>
                  <AlertCircle size={15} style={{ flexShrink: 0 }} /> {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                style={{ width: '100%', padding: '14px', background: 'var(--accent-green)', color: 'var(--accent-green-fg)', border: 'none', borderRadius: '12px', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '13px', letterSpacing: '0.08em', textTransform: 'uppercase', cursor: isLoading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', opacity: isLoading ? 0.7 : 1, boxShadow: 'var(--shadow-accent)' }}
              >
                {isLoading ? <><Loader2 size={16} style={{ animation: 'spin 0.9s linear infinite' }} /> Sending...</> : 'Send Recovery Link'}
              </button>
            </form>
          ) : (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <CheckCircle size={48} style={{ color: 'var(--accent-green)', margin: '0 auto 16px' }} />
              <p style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 700, fontSize: '18px', color: 'var(--text-primary)', marginBottom: '10px' }}>Email sent!</p>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>{message}</p>
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--border-light)', marginTop: '24px', paddingTop: '20px', textAlign: 'center' }}>
            <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
              <ArrowLeft size={14} /> Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
