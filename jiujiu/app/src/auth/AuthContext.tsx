import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setAuthToken, User, ApiError } from '../api/client';
import { registerPushToken } from '../push';

const TOKEN_KEY = '@jiujiu/token';
const CARE_KEY = '@jiujiu/care';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  care: boolean;
  login: (account: string, password: string) => Promise<User>;
  register: (p: { phone?: string; email?: string; password: string; name: string; place_id?: string }) => Promise<User>;
  logout: () => Promise<void>;
  setCare: (v: boolean) => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [care, setCareState] = useState(false);

  const applyToken = useCallback(async (t: string | null) => {
    setToken(t);
    setAuthToken(t);
    if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const saved = await SecureStore.getItemAsync(TOKEN_KEY);
        const careSaved = await AsyncStorage.getItem(CARE_KEY);
        if (careSaved === '1') setCareState(true);
        if (saved) {
          setAuthToken(saved);
          setToken(saved);
          try {
            const me = await api.me();
            setUser(me);
            registerPushToken().catch(() => {});
          } catch {
            await applyToken(null);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [applyToken]);

  const setCare = useCallback((v: boolean) => {
    setCareState(v);
    AsyncStorage.setItem(CARE_KEY, v ? '1' : '0').catch(() => {});
  }, []);

  const login = useCallback(async (account: string, password: string) => {
    const data = await api.login(account, password);
    await applyToken(data.token);
    setUser(data.user);
    registerPushToken(true).catch(() => {});
    return data.user;
  }, [applyToken]);

  const register = useCallback(async (p: { phone?: string; email?: string; password: string; name: string; place_id?: string }) => {
    const data = await api.register(p);
    await applyToken(data.token);
    setUser(data.user);
    registerPushToken(true).catch(() => {});
    return data.user;
  }, [applyToken]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* ignore */ }
    await applyToken(null);
    setUser(null);
  }, [applyToken]);

  const refresh = useCallback(async () => {
    try {
      const me = await api.me();
      setUser(me);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await applyToken(null);
        setUser(null);
      }
    }
  }, [applyToken]);

  return (
    <Ctx.Provider value={{ user, token, loading, care, login, register, logout, setCare, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used within AuthProvider');
  return v;
}

const ADMIN_ROLES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'];
export function useIsAdmin() {
  const { user } = useAuth();
  return !!user && user.roles.some((r) => ADMIN_ROLES.includes(r.role));
}
