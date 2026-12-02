import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE || 'https://37n983lc1g4c79i4awn.traesite.cn/api/v1';

const TOKEN_KEY = 'jiujiu.auth.token';

export const apiBase = API_BASE;

/* ---------------- 类型 ---------------- */

export type Role = { role: string; place_id: string };

export type VolunteerBrief = {
  id: string;
  placeId: string;
  level: string;
  certs: string[];
  status: string;
  duty: boolean;
  pending: boolean;
  hours: number;
};

export type AuthUser = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  roles: Role[];
  volunteer?: VolunteerBrief | null;
};

export type AuthResult = {
  token: string;
  expires_at?: string;
  user: AuthUser;
};

export type RegisterInput = {
  phone?: string;
  email?: string;
  password: string;
  name: string;
  place_id: string;
};

export type ConsentState = {
  currentVersion: string | null;
  agreed: boolean;
  record: { version: string; scope: string[]; agreedAt: string } | null;
};

export type LegalDoc = { version: string; body: string; published_at: string };

export type HealthProfile = {
  name: string;
  age: string;
  blood: string;
  allergy: string;
  history: string;
  meds: string;
  version: number;
  updatedAt?: string;
};

export type Contact = {
  id: string;
  name: string;
  phone: string;
  relation: string;
  notify: boolean;
};

export type GeoPoint = { lat: number; lng: number };

export type TimelineEntry = {
  seq: number;
  type: string;
  at: string;
  payload?: Record<string, unknown>;
};

export type VehicleBrief = {
  id: string;
  name: string;
  battery: number;
  supplies: Record<string, number>;
};

export type Incident = {
  id: string;
  publicNo: string;
  status: string;
  place: string;
  placeId: string;
  createdAt: string;
  symptoms?: string[];
  location?: { lat: number; lng: number; accuracy?: number | null };
  dispatch: {
    id?: string;
    status?: string;
    etaMinutes: number | null;
    vehicle: VehicleBrief | null;
    volunteer: { id: string; name: string; level: string } | null;
  } | null;
  timeline: TimelineEntry[];
};

export type CreateIncidentInput = {
  placeId: string;
  lat?: number;
  lng?: number;
  symptoms: string[];
  contactName: string;
  contactPhone: string;
};

export type CreateIncidentResult = {
  incident: Incident;
  warning?: { code: string; message: string };
};

export type Vehicle = {
  id: string;
  name: string;
  place: string;
  placeId?: string;
  model?: string;
  status: string;
  battery: number;
  location?: GeoPoint;
  lat?: number;
  lng?: number;
  range?: number;
  zone: string;
  supplies: Record<string, number>;
  etaMinutes: number | null;
};

export type AedInspection = {
  id: string;
  result: string;
  items: string[];
  at: string;
};

export type Aed = {
  id: string;
  name: string;
  place: string;
  placeId?: string;
  address: string;
  hours: string;
  status: string;
  battery: number;
  electrodeExpiry: string;
  manager: string;
  location?: GeoPoint;
  lat?: number;
  lng?: number;
  lastInspectionAt: string | null;
  inspections?: AedInspection[];
};

export type VolunteerTask = {
  id: string;
  title: string;
  description: string;
  place: string;
  start: string;
  end: string;
  hours: number;
  status: string;
  assignmentId: string | null;
};

export type VolunteerMe = {
  id: string;
  placeId?: string;
  place?: string;
  level: string;
  certs: string[];
  status?: string;
  duty: boolean;
  pending: boolean;
  hours: number;
  tasks: VolunteerTask[];
};

export type Course = {
  id: string;
  title: string;
  category: string;
  minutes: number;
  steps: string[];
  progress: number;
};

export type SyncOperation = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
};

export type SyncResult = {
  id: string;
  status: 'applied' | 'conflict' | 'rejected';
  code?: string;
  serverVersion?: number;
};

/* ---------------- 错误 ---------------- */

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(status: number, code: string | undefined, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return '发生未知错误，请稍后重试';
}

export function isNetworkError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 0;
}

/* ---------------- Token ---------------- */

const isWeb = Platform.OS === 'web';

export async function readToken(): Promise<string | null> {
  try {
    if (isWeb) return await AsyncStorage.getItem(TOKEN_KEY);
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function writeToken(token: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  try {
    if (isWeb) {
      await AsyncStorage.removeItem(TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // 清除失败时忽略，避免阻塞登出流程
  }
}

/* ---------------- 请求 ---------------- */

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  timeoutMs?: number;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, auth = true, timeoutMs = 15000 } = options;
  const finalHeaders: Record<string, string> = { Accept: 'application/json', ...headers };
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (auth) {
    const token = await readToken();
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', '网络连接失败，请检查网络后重试');
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  const result =
    payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;

  if (!response.ok) {
    const code = typeof result?.code === 'string' ? result.code : 'HTTP_ERROR';
    const message =
      typeof result?.message === 'string' ? result.message : `请求失败（${response.status}）`;
    throw new ApiError(response.status, code, message, result?.data);
  }

  if (result && result.ok === true) return result.data as T;
  return payload as T;
}

/* ---------------- 接口 ---------------- */

export const api = {
  login: (account: string, password: string) =>
    request<AuthResult>('/auth/login', {
      method: 'POST',
      body: { account, password },
      auth: false,
    }),

  register: (input: RegisterInput) =>
    request<AuthResult>('/auth/register', { method: 'POST', body: input, auth: false }),

  logout: () => request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST', body: {} }),

  me: () => request<AuthUser>('/auth/me'),

  consent: () => request<ConsentState>('/consent'),

  acceptConsent: (version: string, scope: string[]) =>
    request<{ version: string; agreed: boolean }>('/consent', {
      method: 'POST',
      body: { version, scope },
    }),

  legal: () => request<LegalDoc>('/legal/current', { auth: false }),

  health: () => request<HealthProfile>('/health'),

  updateHealth: (data: Omit<HealthProfile, 'version' | 'updatedAt'>, version: number) =>
    request<{ version: number }>('/health', {
      method: 'PUT',
      body: data,
      headers: { 'If-Match': String(version) },
    }),

  contacts: () => request<{ items: Contact[] }>('/contacts'),

  addContact: (input: { name: string; phone: string; relation: string }) =>
    request<{ id: string }>('/contacts', { method: 'POST', body: input }),

  createIncident: (input: CreateIncidentInput) =>
    request<CreateIncidentResult>('/incidents', { method: 'POST', body: input }),

  incident: (id: string) => request<Incident>(`/incidents/${id}`),

  cancelIncident: (id: string, reason: string) =>
    request<Incident>(`/incidents/${id}/cancel`, { method: 'POST', body: { reason } }),

  vehicles: () => request<{ items: Vehicle[] }>('/vehicles'),

  aeds: () => request<{ items: Aed[] }>('/aeds'),

  aed: (id: string) => request<Aed>(`/aeds/${id}`),

  inspectAed: (id: string, result: 'normal' | 'fault', items: string[]) =>
    request<{ aedId: string; result: string; lastInspectionAt: string }>(
      `/aeds/${id}/inspections`,
      { method: 'POST', body: { result, items } },
    ),

  volunteerMe: () => request<VolunteerMe>('/volunteers/me'),

  setDuty: (duty: boolean) =>
    request<{ duty: boolean }>('/volunteers/me/duty', { method: 'POST', body: { duty } }),

  acceptTask: (id: string) =>
    request<{ assignmentId: string; status: string }>(`/tasks/${id}/accept`, {
      method: 'POST',
      body: {},
    }),

  checkinTask: (id: string, lat?: number, lng?: number) =>
    request<{ status: string; checkinAt: string }>(`/tasks/${id}/checkin`, {
      method: 'POST',
      body: { lat, lng },
    }),

  completeTask: (id: string, hours: number) =>
    request<{ status: string; hours: number; totalHours: number }>(`/tasks/${id}/complete`, {
      method: 'POST',
      body: { hours },
    }),

  courses: () => request<{ items: Course[] }>('/courses'),

  updateCourseProgress: (id: string, progress: number) =>
    request<{ courseId: string; progress: number }>(`/courses/${id}/progress`, {
      method: 'PUT',
      body: { progress },
    }),

  deviceAlert: (type: string, hr: number) =>
    request<{ id: string; simulated: boolean }>('/device/alerts', {
      method: 'POST',
      body: { type, hr },
    }),

  syncBatch: (operations: SyncOperation[]) =>
    request<{ results: SyncResult[] }>('/sync/batch', {
      method: 'POST',
      body: { operations },
    }),
};
