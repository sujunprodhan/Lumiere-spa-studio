'use client';

import React, { createContext, useContext, useEffect } from 'react';
import { SessionProvider, useSession, signOut } from 'next-auth/react';

const AuthContext = createContext({
  user: null,
  isLoading: true,
  login: () => {},
  logout: () => {},
  updateSession: async () => {},
  session: null,
  status: 'loading',
});

const AuthInnerProvider = ({ children }) => {
  const { data: session, status, update } = useSession();

  useEffect(() => {
    if (typeof window !== 'undefined' && (status === 'unauthenticated' || session?.error === 'UserDeleted')) {
      try {
        localStorage.removeItem('lumiere_user');
      } catch (e) {
        // ignore storage errors
      }
    }
    if (session?.error === 'UserDeleted') {
      signOut({ redirect: false });
    }
  }, [status, session?.error]);

  const user =
    session?.user && session?.error !== 'UserDeleted'
      ? {
          id: session.user.id || '',
          name: session.user.name,
          email: session.user.email,
          role: session.user.role || 'user',
          image: session.user.image,
          provider: session.user.provider || 'credentials',
          hasPassword: Boolean(session.user.hasPassword),
        }
      : null;

  const isLoading = status === 'loading';

  const login = () => {};

  const logout = async () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('lumiere_user');
      } catch (error) {
        console.error('Failed to clear user session:', error);
      }
    }
    await signOut({ callbackUrl: '/login' });
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, updateSession: update, session, status }}>
      {children}
    </AuthContext.Provider>
  );
};

export const AuthProvider = ({ children }) => {
  return (
    <SessionProvider>
      <AuthInnerProvider>{children}</AuthInnerProvider>
    </SessionProvider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
