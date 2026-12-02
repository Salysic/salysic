import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  ApiError,
  api,
  clearToken,
  readToken,
  writeToken,
  type AuthResult,
  type AuthUser,
  type RegisterInput,
} from '../api/client';

const CARE_KEY = 'jiujiu.care.mode';
const USER_KEY = 'jiujiu.auth.user';

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  care: boolean;
  signIn: (account: string, password: string) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setCareMode: (value: boolean) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readCachedUser(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof (parsed as AuthUser).id === 'string') {
      return parsed as AuthUser;
    }
  } catch {
    return null;
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [care, setCare] = useState(false);
  const [loading, setLoading] = useState(true);

  const persistUser = useCallback(async (nextUser: AuthUser | null) => {
    setUser(nextUser);
    try {
      if (nextUser) await AsyncStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      else await AsyncStorage.removeItem(USER_KEY);
    } catch {
      // 本地缓存失败不阻塞登录状态
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedToken, storedCare, cachedUser] = await Promise.all([
          readToken(),
          AsyncStorage.getItem(CARE_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (!active) return;
        setCare(storedCare === '1');
        if (!storedToken) return;
        setToken(storedToken);
        setUser(readCachedUser(cachedUser));
        try {
          const me = await api.me();
          if (active) await persistUser(me);
        } catch (err) {
          const unauthorized = err instanceof ApiError && err.status === 401;
          if (unauthorized) {
            await clearToken();
            if (active) {
              setToken(null);
              await persistUser(null);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [persistUser]);

  const applyAuth = useCallback(
    async (result: AuthResult) => {
      await writeToken(result.token);
      setToken(result.token);
      await persistUser(result.user);
    },
    [persistUser],
  );

  const signIn = useCallback(
    async (account: string, password: string) => {
      const result = await api.login(account.trim(), password);
      await applyAuth(result);
    },
    [applyAuth],
  );

  const signUp = useCallback(
    async (input: RegisterInput) => {
      const result = await api.register(input);
      await applyAuth(result);
    },
    [applyAuth],
  );

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // 服务端登出失败也要清理本地会话
    }
    await clearToken();
    setToken(null);
    await persistUser(null);
  }, [persistUser]);

  const refreshUser = useCallback(async () => {
    const me = await api.me();
    await persistUser(me);
  }, [persistUser]);

  const setCareMode = useCallback((value: boolean) => {
    setCare(value);
    AsyncStorage.setItem(CARE_KEY, value ? '1' : '0').catch(() => undefined);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      loading,
      care,
      signIn,
      signUp,
      signOut,
      refreshUser,
      setCareMode,
    }),
    [token, user, loading, care, signIn, signUp, signOut, refreshUser, setCareMode],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用');
  return ctx;
}
