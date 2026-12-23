import { useState } from 'react';
import { useAuthContext } from './useAuthContext';
import { apiFetch, ApiError } from '../lib/api';
import type { AuthUser } from '../types';

export const useSignup = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { dispatch } = useAuthContext();

  const signup = async (name: string, email: string, password: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const user = await apiFetch<AuthUser>('/api/user/signup', {
        method: 'POST',
        body: { name, email, password },
      });
      localStorage.setItem('user', JSON.stringify(user));
      dispatch({ type: 'LOGIN', payload: user });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Signup failed');
    } finally {
      setIsLoading(false);
    }
  };

  return { signup, isLoading, error };
};
