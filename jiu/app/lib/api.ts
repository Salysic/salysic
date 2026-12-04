import Constants from 'expo-constants';
import { Platform } from 'react-native';

const extraBase = (Constants.expoConfig?.extra as any)?.apiBase as string | undefined;

export const API_BASE =
  Platform.OS === 'web' ? '/api/v1' : (extraBase || 'https://37n983lc1g4c79i4awn.traesite.cn/api/v1');

let currentToken = '';

export function setApiToken(token: string | null) {
  currentToken = token || '';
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

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: any;
  auth?: boolean;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export async function api<T = any>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, auth = true, headers = {}, timeoutMs = 20000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth && currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        ...headers
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
    const text = await res.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { /* ignore */ }
    if (!res.ok || (json && json.ok === false)) {
      throw new ApiError((json && json.message) || `请求失败（${res.status}）`, (json && json.code) || 'HTTP_ERROR', res.status);
    }
    return (json && json.data !== undefined ? json.data : json) as T;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    if (e?.name === 'AbortError') throw new ApiError('网络超时，请稍后重试', 'TIMEOUT');
    throw new ApiError('无法连接服务器，请检查网络', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}
