'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { OwnProfileDTO } from '@campus-crush/shared';
import { api, ApiError } from '@/lib/api';
import { chatDevice } from '@/lib/private-chat';

interface AuthContextValue {
  user: OwnProfileDTO | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setUser: (user: OwnProfileDTO | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<OwnProfileDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: OwnProfileDTO }>('/api/auth/me');
      setUser(data.user);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const userId = user?.userId;
  useEffect(() => {
    if (userId) void chatDevice(userId).catch(() => {});
  }, [userId]);

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
