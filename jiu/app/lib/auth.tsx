import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setApiToken } from './api';

export type User = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  roles: { role: string; placeId: string | null }[];
  permissions: string[];
  isAdmin?: boolean;
  placeName?: string;
  volunteer?: any;
};

type AuthState = {
  ready: boolean;
  token: string | null;
  user: User | null;
  login: (account: string, password: string) => Promise<User>;
  register: (input: { name: string; phone: string; password: string; placeId?: string }) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<User | null>;
};

const AuthContext = createContext<AuthState | null>(null);
const TOKEN_KEY = 'sr_token';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const applySession = useCallback(async (nextToken: string, nextUser: User) => {
    setApiToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    await AsyncStorage.setItem(TOKEN_KEY, nextToken);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api<User>('/auth/me');
      setUser(me);
      return me;
    } catch (e: any) {
      if (e?.status === 401 || e?.status === 403) {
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
          } catch (e) {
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

  const login = useCallback(async (account: string, password: string) => {
    const data = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST', body: { account, password }, auth: false
    });
    await applySession(data.token, data.user);
    return data.user;
  }, [applySession]);

  const register = useCallback(async (input: { name: string; phone: string; password: string; placeId?: string }) => {
    const data = await api<{ token: string; user: User }>('/auth/register', {
      method: 'POST', body: input, auth: false
    });
    await applySession(data.token, data.user);
    return data.user;
  }, [applySession]);

  const logout = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    setApiToken(null);
    setToken(null);
    setUser(null);
    await AsyncStorage.removeItem(TOKEN_KEY);
  }, []);

  const value = useMemo(() => ({ ready, token, user, login, register, logout, refresh }), [ready, token, user, login, register, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
