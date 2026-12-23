import { useAuthContext } from './useAuthContext';
import { apiFetch } from '../lib/api';

export const useLogout = () => {
  const { dispatch } = useAuthContext();

  const logout = () => {
    apiFetch('/api/user/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('user');
    dispatch({ type: 'LOGOUT' });
  };

  return { logout };
};
