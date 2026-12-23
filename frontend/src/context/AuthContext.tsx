import { createContext, useReducer, useEffect, useState, type Dispatch, type ReactNode } from 'react';
import { UNAUTHORIZED_EVENT } from '../lib/api';
import type { AuthUser } from '../types';

export interface AuthState {
  user: AuthUser | null;
}

export type AuthAction =
  | { type: 'LOGIN'; payload: AuthUser }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_USER'; payload: Partial<AuthUser> };

export interface AuthContextValue extends AuthState {
  dispatch: Dispatch<AuthAction>;
  authReady: boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(raw: AuthUser): AuthUser {
  const id = raw.id || raw._id;
  return { ...raw, id, _id: id };
}

export const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'LOGIN':
      return { user: normalizeUser(action.payload) };
    case 'LOGOUT':
      return { user: null };
    case 'UPDATE_USER':
      if (!state.user) return state;
      return { user: normalizeUser({ ...state.user, ...action.payload }) };
    default:
      return state;
  }
};

export const AuthContextProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(authReducer, { user: null });
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const parsed = JSON.parse(stored) as AuthUser;
        if (parsed && parsed.token) {
          dispatch({ type: 'LOGIN', payload: parsed });
        }
      }
    } catch {
      localStorage.removeItem('user');
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (state.user) {
      localStorage.setItem('user', JSON.stringify(state.user));
    } else {
      localStorage.removeItem('user');
    }
  }, [state.user, authReady]);

  useEffect(() => {
    const onUnauthorized = () => {
      localStorage.removeItem('user');
      dispatch({ type: 'LOGOUT' });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, dispatch, authReady }}>
      {children}
    </AuthContext.Provider>
  );
};
