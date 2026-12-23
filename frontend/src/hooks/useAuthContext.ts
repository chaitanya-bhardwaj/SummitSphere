import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';

export const useAuthContext = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used inside an AuthContextProvider');
  }
  return context;
};
