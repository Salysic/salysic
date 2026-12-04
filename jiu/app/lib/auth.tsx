import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setApiToken } from './api';

export type User = {
  id: string;
  name: string;
  phone?: string;
  role?: string;
  avatar?: string;
  points?: number;
  createdAt?: string;
  [key: string]: any;
};

type AuthContextValue = {
  ready: boolean;
  token: string | null;
  user: User | null;
  login: (account: string, password: string) => Promise<User>;
  register: (payload: { name: string; phone: string; password: string; [key: string]: any }) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<User | null>;
};

const TOKEN_KEY = 'sr_token';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const apply = useCallback(async (t: string, u: User) => {
    setApiToken(t);
    setToken(t);
    setUser(u);
    await AsyncStorage.setItem(TOKEN_KEY, t);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api<User>('/auth/me');
      setUser(me);
      return me;
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        setApiToken(null);
        setToken(null);
        setUser(null);
        await AsyncStorage.removeItem(TOKEN_KEY);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(TOKEN_KEY);
        if (saved) {
          setApiToken(saved);
          setToken(saved);
          try {
            const me = await api<User>('/auth/me');
            setUser(me);
          } catch {
            setApiToken(null);
            setToken(null);
            await AsyncStorage.removeItem(TOKEN_KEY);
          }
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const login = useCallback(
    async (account: string, password: string) => {
      const data = await api<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: { account, password },
        auth: false,
      });
      await apply(data.token, data.user);
      return data.user;
    },
    [apply]
  );

  const register = useCallback(
    async (payload: { name: string; phone: string; password: string; [key: string]: any }) => {
      const data = await api<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: payload,
        auth: false,
      });
      await apply(data.token, data.user);
      return data.user;
    },
    [apply]
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {}
    setApiToken(null);
    setToken(null);
    setUser(null);
    await AsyncStorage.removeItem(TOKEN_KEY);
  }, []);

  const value = useMemo(
    () => ({ ready, token, user, login, register, logout, refresh }),
    [ready, token, user, login, register, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
