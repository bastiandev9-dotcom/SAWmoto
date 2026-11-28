'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import {
  AuthUser,
  getMe,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  setupAdmin as setupAdminRequest,
} from '@/lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  register: (username: string, password: string) => Promise<AuthUser>;
  setupAdmin: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const session = await getMe();
      setUser(session.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('sawmoto:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sawmoto:unauthorized', handleUnauthorized);
  }, [refresh]);

  const login = useCallback(async (username: string, password: string) => {
    const session = await loginRequest(username, password);
    setUser(session.user);
    return session.user;
  }, []);

  const register = useCallback(async (username: string, password: string) => {
    const session = await registerRequest(username, password);
    setUser(session.user);
    return session.user;
  }, []);

  const setupAdmin = useCallback(async (username: string, password: string) => {
    const session = await setupAdminRequest(username, password);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
    }
  }, []);

  const isAdmin = user?.role === 'admin';

  const value = useMemo(
    () => ({ user, loading, isAdmin, login, register, setupAdmin, logout, refresh }),
    [user, loading, isAdmin, login, register, setupAdmin, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
