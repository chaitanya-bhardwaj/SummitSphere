import { useState } from 'react';
import { useAuthContext } from './useAuthContext';
import { apiFetch, ApiError } from '../lib/api';
import type { AuthUser } from '../types';

export const useLogin = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { dispatch } = useAuthContext();

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const user = await apiFetch<AuthUser>('/api/user/login', {
        method: 'POST',
        body: { email, password },
      });
      localStorage.setItem('user', JSON.stringify(user));
      dispatch({ type: 'LOGIN', payload: user });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return { login, isLoading, error };
};
