import { Platform } from 'react-native';
import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra || {}) as { apiBase?: string };

export const API_BASE =
  Platform.OS === 'web' ? '/api/v1' : extra.apiBase || 'https://37n983lc1g4c79i4awn.traesite.cn/api/v1';

let token = '';

export function setApiToken(t: string | null) {
  token = t || '';
}

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'ERROR', status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export async function api<T = any>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, headers = {}, timeoutMs = 20000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(API_BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {}
    if (!res.ok || (json && json.ok === false)) {
      throw new ApiError(json?.message || `请求失败（${res.status}）`, json?.code || 'HTTP_ERROR', res.status);
    }
    return (json && json.data !== undefined ? json.data : json) as T;
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') throw new ApiError('网络超时，请稍后重试', 'TIMEOUT');
    throw new ApiError('无法连接服务器，请检查网络', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}
