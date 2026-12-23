import { useState, useEffect, type CSSProperties, type FormEvent } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';

const ResetPassword = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    document.title = 'New Password — SummitSphere';
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await apiFetch(`/api/user/reset-password/${token}`, {
        method: 'POST',
        body: { password },
      });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password update failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const inputStyle: CSSProperties = {
    width: '100%',
    paddingLeft: '42px',
    paddingRight: '42px',
    paddingTop: '13px',
    paddingBottom: '13px',
    background: 'var(--bg-input)',
    border: '2px solid var(--border-primary)',
    borderRadius: '12px',
    fontFamily: 'Syne, sans-serif',
    fontWeight: 500,
    fontSize: '14px',
    color: 'var(--text-primary)',
    transition: 'border-color 0.2s',
  };

  return (
    <div style={{ minHeight: 'var(--page-height)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', padding: '24px', transition: 'background 0.3s ease' }}>
      <div style={{ width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '36px' }}>
          <div style={{ width: '64px', height: '64px', background: 'var(--accent-green-bg)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Lock size={28} style={{ color: 'var(--accent-green)' }} />
          </div>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '30px', color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: '6px' }}>
            New Password
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Choose a strong new password</p>
        </div>

        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '20px', padding: 'clamp(16px, 4vw, 32px)', boxShadow: 'var(--shadow-md)' }}>
          {success ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <ShieldCheck size={48} style={{ color: 'var(--accent-green)', margin: '0 auto 16px' }} />
              <p style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 700, fontSize: '20px', color: 'var(--text-primary)', marginBottom: '8px' }}>Password updated!</p>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Redirecting to login...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {[
                { id: 'reset-password', label: 'New Password', value: password, set: setPassword, placeholder: 'At least 6 characters' },
                { id: 'reset-confirm', label: 'Confirm Password', value: confirmPassword, set: setConfirmPassword, placeholder: 'Repeat new password' },
              ].map((field, idx) => (
                <div key={field.label}>
                  <label htmlFor={field.id} style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {field.label}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)', pointerEvents: 'none' }} />
                    <input
                      id={field.id}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder={field.placeholder}
                      required
                      minLength={6}
                      value={field.value}
                      onChange={(e) => field.set(e.target.value)}
                      style={{ ...inputStyle, paddingRight: idx === 0 ? '42px' : '16px' }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-green)'; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
                    />
                    {idx === 0 && (
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', display: 'flex' }}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'var(--accent-rose-bg)', borderRadius: '10px', border: '1px solid var(--accent-rose)', fontSize: '12px', fontWeight: 600, color: 'var(--accent-rose)' }}>
                  <AlertCircle size={15} style={{ flexShrink: 0 }} /> {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                style={{ width: '100%', padding: '14px', background: 'var(--accent-green)', color: 'var(--accent-green-fg)', border: 'none', borderRadius: '12px', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '13px', letterSpacing: '0.08em', textTransform: 'uppercase', cursor: isLoading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', opacity: isLoading ? 0.7 : 1, boxShadow: 'var(--shadow-accent)', marginTop: '4px' }}
              >
                {isLoading ? <><Loader2 size={16} style={{ animation: 'spin 0.9s linear infinite' }} /> Updating...</> : 'Update Password'}
              </button>
            </form>
          )}
          <div style={{ borderTop: '1px solid var(--border-light)', marginTop: '24px', paddingTop: '20px', textAlign: 'center' }}>
            <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
