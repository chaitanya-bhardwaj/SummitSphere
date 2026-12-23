import GoogleSignIn from '../components/GoogleSignIn';
import { useState, useEffect, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSignup } from '../hooks/useSignup';
import { User, Mail, Lock, AlertCircle } from 'lucide-react';

const HERO = '/signup-hero.webp';

const Signup = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { signup, error, isLoading } = useSignup();

  useEffect(() => {
    document.title = 'Create Account — SummitSphere';
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await signup(name, email, password);
  };

  const inputStyle: CSSProperties = {
    width: '100%',
    paddingLeft: '42px',
    paddingRight: '16px',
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
    <div className="auth-layout">
      <div className="auth-photo">
        <img src={HERO} alt="Mountain trek" style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(26,18,8,0.75) 0%, rgba(45,106,79,0.5) 100%)' }} />
        <div style={{ position: 'absolute', bottom: '48px', left: '48px', right: '48px' }}>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '38px', color: 'white', lineHeight: 1.1, letterSpacing: '-0.03em', marginBottom: '12px' }}>
            Plan your<br />next trek.
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '14px', lineHeight: 1.6 }}>
            Save routes, build packing lists, and share trails across India.
          </p>
        </div>
      </div>

      <div className="auth-content">
        <div style={{ width: '100%', maxWidth: '400px' }}>

          <h3 style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '32px', color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: '6px' }}>
            Create account
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px' }}>Start your trekking journey today</p>

          <GoogleSignIn />
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {[
              { id: 'signup-name', label: 'Full Name', type: 'text', autoComplete: 'name', value: name, set: setName, placeholder: 'Your name', icon: <User size={16} />, minLength: 2 },
              { id: 'signup-email', label: 'Email', type: 'email', autoComplete: 'email', value: email, set: setEmail, placeholder: 'you@example.com', icon: <Mail size={16} />, minLength: undefined },
              { id: 'signup-password', label: 'Password', type: 'password', autoComplete: 'new-password', value: password, set: setPassword, placeholder: 'At least 6 characters', icon: <Lock size={16} />, minLength: 6 },
            ].map((field) => (
              <div key={field.label}>
                <label htmlFor={field.id} style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  {field.label}
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)', pointerEvents: 'none', display: 'flex' }}>
                    {field.icon}
                  </span>
                  <input
                    id={field.id}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    required
                    minLength={field.minLength}
                    value={field.value}
                    onChange={(e) => field.set(e.target.value)}
                    placeholder={field.placeholder}
                    style={inputStyle}
                    onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-green)'; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
                  />
                </div>
              </div>
            ))}

            {error && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'var(--accent-rose-bg)', borderRadius: '10px', border: '1px solid var(--accent-rose)' }}>
                <AlertCircle size={15} style={{ color: 'var(--accent-rose)', flexShrink: 0 }} />
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-rose)' }}>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              style={{ width: '100%', padding: '14px', background: 'var(--accent-green)', color: 'var(--accent-green-fg)', border: 'none', borderRadius: '12px', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '13px', letterSpacing: '0.08em', textTransform: 'uppercase', cursor: isLoading ? 'not-allowed' : 'pointer', opacity: isLoading ? 0.7 : 1, transition: 'all 0.2s', marginTop: '4px', boxShadow: 'var(--shadow-accent)' }}
            >
              {isLoading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p style={{ marginTop: '16px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
            Already a member?{' '}
            <Link to="/login" style={{ fontWeight: 700, color: 'var(--accent-green)' }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;
