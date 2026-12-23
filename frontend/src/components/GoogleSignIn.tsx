import { useEffect, useRef, useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useAuthContext } from '../hooks/useAuthContext';
import { useDarkMode } from '../context/DarkModeContext';
import { apiFetch } from '../lib/api';
import type { AuthUser } from '../types';

export default function GoogleSignIn() {
  const { dispatch } = useAuthContext();
  const { isDark } = useDarkMode();
  const [clientId, setClientId] = useState<string | null>();
  const wrapper = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ clientId: string | null }>('/api/user/google/config', { signal: controller.signal })
      .then(config => setClientId(config.clientId)).catch(() => {
        if (!controller.signal.aborted) {
          setClientId(null);
          setMessage('Unavailable');
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const element = wrapper.current;
    if (!element || !clientId) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.min(400, Math.floor(entry.contentRect.width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [clientId]);

  if (clientId === undefined || (!clientId && !import.meta.env.DEV)) return null;
  const failed = () => setMessage('Google sign-in is unavailable. Please try again.');
  return (
    <div ref={wrapper} className="google-sign-in">
      {!clientId ? (
        <button type="button" disabled className="google-unavailable">
          Continue with Google <small>{message || 'Setup needed'}</small>
        </button>
      ) : width > 0 && (
        <div style={{ width: '100%', maxWidth: '400px', overflow: 'hidden', borderRadius: '999px', display: 'flex', justifyContent: 'center' }}>
          <GoogleOAuthProvider clientId={clientId} onScriptLoadError={failed}>
            <GoogleLogin key={isDark ? 'dark' : 'light'} theme={isDark ? 'filled_black' : 'outline'} shape="pill" width={width} text="continue_with" onError={failed} onSuccess={async ({ credential }) => {
              setMessage('Signing in…');
              try {
                const user = await apiFetch<AuthUser>('/api/user/google', { method: 'POST', body: { credential } });
                dispatch({ type: 'LOGIN', payload: user });
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Sign-in failed.');
              }
            }} />
          </GoogleOAuthProvider>
        </div>
      )}
      {clientId && message && <p role="status">{message}</p>}
      <p className="google-divider">or use email</p>
    </div>
  );
}
