// 救在身边 · API 客户端（与服务端契约对齐）
import { Alert } from 'react-native';

export const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE || 'https://37n983lc1g4c79i4awn.traesite.cn/api/v1';

let authToken: string | null = null;
export function setAuthToken(t: string | null) { authToken = t; }
export function getAuthToken() { return authToken; }

export class ApiError extends Error {
  code?: string;
  status: number;
  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, opts: { method?: string; body?: any; token?: string | null; idempotency?: string; ifMatch?: string | number; raw?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const tok = opts.token !== undefined ? opts.token : authToken;
  if (tok) headers.Authorization = `Bearer ${tok}`;
  if (opts.idempotency) headers['X-Idempotency-Key'] = opts.idempotency;
  if (opts.ifMatch !== undefined) headers['If-Match'] = String(opts.ifMatch);
  const res = await fetch(API_BASE + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (opts.raw) return text as unknown as T;
  if (!res.ok || !json || json.ok === false) {
    throw new ApiError(res.status, json?.code, json?.message || `请求失败 (${res.status})`);
  }
  return json.data as T;
}

/* ---------------- 类型 ---------------- */
export interface User {
  id: string; name: string; phone: string | null; email: string | null;
  roles: { role: string; place_id: string | null }[];
  volunteer: { id: string; placeId: string; level: string; certs: string[]; status: string; duty: boolean; pending: boolean; hours: number } | null;
}
export interface Incident {
  id: string; publicNo: string; source: string; placeId: string; place: string; status: string; reporterId: string;
  location: { lat: number; lng: number; accuracy: number | null };
  symptoms: string[]; contact: { name: string; phone: string };
  createdAt: string; dispatchedAt: string | null; arrivedAt: string | null; closedAt: string | null; version: number;
  dispatch: { id: string; status: string; etaMinutes: number | null; vehicle: { id: string; name: string; battery: number; supplies: Record<string, number> } | null; volunteer: { id: string; name: string; level: string } | null } | null;
  timeline: { seq: number; type: string; at: string; payload: Record<string, any> }[];
  responses: { userId: string; name: string; kind: string; at: string }[];
  declines: { userId: string; name: string; reason: string | null; at: string }[];
  responder: { id: string; name: string } | null;
  responderAt: string | null;
  calls: { id: string; callerName: string; calleeName: string; purpose: string; status: string; mode: string; virtualNumber: string | null; at: string }[];
}
export interface NearbyIncident {
  id: string; publicNo: string; placeId: string; place: string; status: string;
  symptoms: string[]; createdAt: string; location: { lat: number | null; lng: number | null };
  distanceMeters: number | null; responsesCount: number; respondedByMe: boolean; declinedByMe: boolean;
  primaryResponder: string | null;
}
export interface CallTarget { role: string; label: string; name: string; phone: string; userId: string | null }
export interface PlaceOption { id: string; parentId: string | null; name: string; type: string; level: number; center: { lat: number | null; lng: number | null } }
export interface RescuerApplication {
  id: string; placeId: string; place: string; realName: string; phone: string | null;
  certType: string | null; certNo: string | null; certIssuer: string | null;
  status: string; reviewNote: string | null; createdAt: string; reviewedAt: string | null; hasImage: boolean;
}
export interface Vehicle { id: string; name: string; placeId: string; place: string; model: string; status: string; battery: number; location: { lat: number; lng: number }; range: number; zone: string; supplies: Record<string, number>; etaMinutes: number | null; updatedAt: string; }
export interface VolunteerTask { id: string; title: string; description: string; place: string; start: string | null; end: string | null; needCount: number; hours: number; status: string; assignmentId: string | null; taskStatus: string; checkinAt: string | null; completedAt: string | null; }
export interface VolunteerMe { id: string; placeId: string; place: string; level: string; certs: string[]; status: string; duty: boolean; pending: boolean; hours: number; tasks: VolunteerTask[]; }
export interface Aed { id: string; name: string; placeId: string; place: string; address: string; hours: string; status: string; battery: number; electrodeExpiry: string; manager: string; location: { lat: number; lng: number }; lastInspectionAt: string | null; }
export interface AedDetail extends Aed { inspections: { id: string; result: string; items: string[]; at: string }[]; }
export interface Course { id: string; title: string; category: string; minutes: number; steps: string[]; progress: number; }
export interface HealthProfile { name: string; age: string; blood: string; allergy: string; history: string; meds: string; version: number; updatedAt: string; }
export interface Contact { id: string; name: string; phone: string; relation: string; notify: boolean; }
export interface TaskItem { id: string; title: string; description: string; placeId: string; place: string; start: string | null; end: string | null; needCount: number; hours: number; status: string; mine: boolean; assignmentId: string | null; }
export interface SyncResult { id: string; status: string; code?: string; hours?: number; serverVersion?: number; [k: string]: any; }
export interface NotificationItem {
  id: string; type: string; level: string; title: string; body: string | null;
  entityType: string | null; entityId: string | null; read: boolean; readAt: string | null; createdAt: string;
}
export interface Announcement {
  id: string; title: string; body: string | null; level: string; pinned: boolean;
  placeId: string | null; place: string; createdAt: string;
}
export interface HomeSummary {
  aedTotal: number; aedNormal: number; volunteerTotal: number; volunteerOnline: number;
  certifiedVolunteers: number; avgResponseMinutes: number; incidentTotal: number;
  trainingOpen: number; myEnrollments: number; unread: number;
}
export interface TrainingSession {
  id: string; placeId: string | null; place: string; title: string; category: string;
  description: string; teacher: string; location: string; startsAt: string | null; endsAt: string | null;
  signupDeadline: string | null; quota: number; enrolled: number; remaining: number; status: string;
  mine: { id: string; status: string; enrolledAt: string } | null;
}
export interface TrainingRecord {
  id: string; sessionId: string; title: string; category: string; startsAt: string | null;
  endsAt: string | null; location: string; teacher: string; place: string; status: string;
  enrolledAt: string; completedAt: string | null;
}
export interface QuizQuestion { id: string; category: string; question: string; options: string[]; }
export interface QuizAttempt {
  id: string; score: number; total: number; passed: boolean;
  detail: { questionId: string; question: string; options: string[]; chosen: number | null; answer: number; correct: boolean; explanation: string | null }[];
  createdAt: string;
}
export interface AssistantScenario { id: string; icon: string; title: string; }
export interface AssistantReply {
  question: string; matched: string | null; title?: string; category?: string; summary?: string;
  steps?: string[]; warning?: string; reply?: string; severity?: 'critical' | 'urgent' | 'info';
  source?: 'ai' | 'kb'; aiEnabled?: boolean; suggestions: AssistantScenario[];
}
export interface SimulationItem { id: string; icon: string; title: string; difficulty: string; minutes: number; summary: string; }
export interface SimulationTurn {
  situation: string;
  feedback: { verdict: 'good' | 'partial' | 'risky'; text: string } | null;
  options: string[];
  done: boolean;
  score: number | null;
  debrief: string[];
}
export interface DeviceItem {
  id: string; placeId: string; place: string; type: string; typeLabel: string;
  name: string; model: string; serialNo: string; status: string; statusLabel: string;
  battery: number | null; ownerUserId: string | null; ownerName: string; refId: string | null;
  meta: Record<string, any>; lastSeenAt: string | null; createdAt: string;
  bindCode?: string | null; hasToken?: boolean; ingestToken?: string;
  lastEvent?: { level: string; type: string; message: string; createdAt: string } | null;
}
export interface DeviceTelemetry { id: string; hr: number | null; spo2: number | null; lat: number | null; lng: number | null; battery: number | null; at: string; }
export interface DeviceEvent { id: string; level: string; type: string; message: string; createdAt: string; }
export interface DeviceDetail { device: DeviceItem; telemetry: DeviceTelemetry[]; events: DeviceEvent[]; linked: any; mine: boolean; }

/* ---------------- 认证 ---------------- */
export const api = {
  register: (p: { phone?: string; email?: string; password: string; name: string; place_id?: string }) =>
    apiFetch<{ token: string; expires_at: string; user: User }>('/auth/register', { method: 'POST', body: p }),
  login: (account: string, password: string) =>
    apiFetch<{ token: string; expires_at: string; user: User }>('/auth/login', { method: 'POST', body: { account, password } }),
  logout: () => apiFetch<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),
  me: () => apiFetch<User>('/auth/me'),
  legalCurrent: () => apiFetch<{ version: string; published_at: string; body: string }>('/legal/current'),
  consentGet: () => apiFetch<{ currentVersion: string | null; agreed: boolean; record: { version: string; scope: string[]; agreedAt: string } | null }>('/consent'),
  consentAccept: (version: string, scope: string[]) => apiFetch<{ version: string; agreed: boolean }>('/consent', { method: 'POST', body: { version, scope } }),

  /* ---------------- 呼救 ---------------- */
  incidentsCreate: (input: { placeId?: string; lat?: number; lng?: number; accuracy?: number; symptoms?: string[]; contactName?: string; contactPhone?: string; source?: string; consentVersion?: string }, idempotencyKey: string) =>
    apiFetch<{ incident: Incident; dispatch?: Incident['dispatch']; warning?: { status: number; code: string; message: string } }>('/incidents', { method: 'POST', body: input, idempotency: idempotencyKey }),
  incidentsMine: () => apiFetch<{ items: Incident[] }>('/incidents?mine=1'),
  incident: (id: string) => apiFetch<Incident>(`/incidents/${id}`),
  incidentCancel: (id: string, reason: string) => apiFetch<Incident>(`/incidents/${id}/cancel`, { method: 'POST', body: { reason } }),
  incidentArrive: (id: string) => apiFetch<Incident>(`/incidents/${id}/arrive`, { method: 'POST' }),
  incidentClose: (id: string) => apiFetch<Incident>(`/incidents/${id}/close`, { method: 'POST' }),
  incidentRespond: (id: string, note?: string) => apiFetch<{ incident: Incident; responded: boolean }>(`/incidents/${id}/respond`, { method: 'POST', body: { note } }),
  incidentsNearby: () => apiFetch<{ items: NearbyIncident[]; duty: boolean }>('/incidents/nearby'),
  incidentDecline: (id: string, reason?: string) => apiFetch<{ declined: boolean; already: boolean }>(`/incidents/${id}/decline`, { method: 'POST', body: { reason } }),
  callTargets: (id: string) => apiFetch<{ items: CallTarget[] }>(`/incidents/${id}/call-targets`),
  incidentCall: (id: string, toUserId?: string, purpose?: string) => apiFetch<{
    id: string; name: string; phone: string; telUrl: string; mode: string; provider: string;
    virtualNumber: string | null; expiresAt: string | null; recording: boolean; notice?: string; warning?: string | null;
  }>(`/incidents/${id}/call`, { method: 'POST', body: { toUserId, purpose } }),
  places: () => apiFetch<{ items: PlaceOption[] }>('/places'),

  /* ---------------- 车辆 ---------------- */
  vehicles: () => apiFetch<{ items: Vehicle[] }>('/vehicles'),
  vehicleCommand: (id: string, command: string) => apiFetch<{ vehicleId: string; command: string; status: string }>(`/vehicles/${id}/commands`, { method: 'POST', body: { command } }),

  /* ---------------- 志愿者 ---------------- */
  volunteerMe: () => apiFetch<VolunteerMe>('/volunteers/me'),
  volunteerDuty: (on: boolean, lat?: number, lng?: number) => apiFetch<{ duty: boolean }>('/volunteers/me/duty', { method: 'POST', body: { duty: on, lat, lng } }),
  volunteerLocation: (lat: number, lng: number) => apiFetch<{ lat: number; lng: number; at: string }>('/volunteers/me/location', { method: 'POST', body: { lat, lng } }),
  volunteerList: () => apiFetch<{ items: (VolunteerMe & { name: string; phone: string })[] }>('/volunteers'),
  volunteerVerify: (id: string, decision: string, certs?: string[]) => apiFetch<{ id: string; pending: boolean; status: string }>(`/volunteers/${id}/verify`, { method: 'POST', body: { decision, certs } }),
  volunteerApply: (placeId: string) => apiFetch<{ id: string; pending: boolean }>('/volunteers/apply', { method: 'POST', body: { placeId } }),
  rescuerApplication: () => apiFetch<{
    application: RescuerApplication | null;
    volunteer: { id: string; placeId: string; place: string; level: string; pending: boolean; status: string; certs: string[]; certifiedAt: string | null } | null;
    certified: boolean;
    certStatus: string;
  }>('/rescuer/application'),
  rescuerApply: (data: { placeId: string; realName: string; phone: string; certType: string; certNo: string; certIssuer?: string; certImage?: string }) =>
    apiFetch<RescuerApplication>('/rescuer/application', { method: 'POST', body: data }),
  tasks: () => apiFetch<{ items: TaskItem[] }>('/tasks'),
  taskAccept: (id: string) => apiFetch<{ assignmentId: string; status: string }>(`/tasks/${id}/accept`, { method: 'POST' }),
  taskCheckin: (id: string, lat?: number, lng?: number) => apiFetch<{ status: string; checkinAt: string }>(`/tasks/${id}/checkin`, { method: 'POST', body: { lat, lng } }),
  taskComplete: (id: string, hours?: number, note?: string) => apiFetch<{ status: string; hours: number; totalHours: number }>(`/tasks/${id}/complete`, { method: 'POST', body: { hours, note } }),

  /* ---------------- AED ---------------- */
  aeds: () => apiFetch<{ items: Aed[] }>('/aeds'),
  aed: (id: string) => apiFetch<AedDetail>(`/aeds/${id}`),
  aedInspect: (id: string, result: string, items: string[]) => apiFetch<{ aedId: string; result: string; lastInspectionAt: string }>(`/aeds/${id}/inspections`, { method: 'POST', body: { result, items } }),

  /* ---------------- 课程 ---------------- */
  courses: () => apiFetch<{ items: Course[] }>('/courses'),
  courseProgress: (id: string, progress: number) => apiFetch<{ courseId: string; progress: number }>(`/courses/${id}/progress`, { method: 'PUT', body: { progress } }),

  /* ---------------- 健康/联系人 ---------------- */
  healthGet: () => apiFetch<HealthProfile>('/health'),
  healthPut: (data: Partial<HealthProfile>, version: number) => apiFetch<{ version: number }>('/health', { method: 'PUT', body: data, ifMatch: version }),
  contactsGet: () => apiFetch<{ items: Contact[] }>('/contacts'),
  contactCreate: (c: { name: string; phone: string; relation?: string }) => apiFetch<{ id: string }>('/contacts', { method: 'POST', body: c }),
  contactUpdate: (id: string, c: Partial<Contact>) => apiFetch<{ updated: boolean }>(`/contacts/${id}`, { method: 'PUT', body: c }),
  contactDelete: (id: string) => apiFetch<{ deleted: boolean }>(`/contacts/${id}`, { method: 'DELETE' }),

  /* ---------------- 同步 / 设备 / 后台 ---------------- */
  syncBatch: (operations: { id: string; type: string; payload: any }[]) =>
    apiFetch<{ results: SyncResult[] }>('/sync/batch', { method: 'POST', body: { operations } }),
  deviceAlert: (type: string, hr?: number) => apiFetch<{ id: string; simulated: boolean }>('/device/alerts', { method: 'POST', body: { type, hr } }),

  /* ---------------- 通知 ---------------- */
  notifications: (unread = false) => apiFetch<{ items: NotificationItem[]; unread: number }>(`/notifications${unread ? '?unread=1' : ''}`),
  notificationRead: (id: string) => apiFetch<{ id: string; read: boolean }>(`/notifications/${id}/read`, { method: 'POST' }),
  notificationsReadAll: () => apiFetch<{ read: boolean }>('/notifications/read-all', { method: 'POST' }),
  registerPushToken: (token: string, platform: string) => apiFetch<{ registered: boolean }>('/push-tokens', { method: 'POST', body: { token, platform } }),

  /* ---------------- 公告 / 首页 ---------------- */
  announcements: () => apiFetch<{ items: Announcement[] }>('/announcements'),
  homeSummary: () => apiFetch<HomeSummary>('/home/summary'),

  /* ---------------- 培训报名 ---------------- */
  trainingSessions: () => apiFetch<{ items: TrainingSession[] }>('/training/sessions'),
  trainingMy: () => apiFetch<{ items: TrainingRecord[] }>('/training/my'),
  trainingEnroll: (id: string) => apiFetch<TrainingSession>(`/training/sessions/${id}/enroll`, { method: 'POST' }),
  trainingCancel: (id: string) => apiFetch<TrainingSession>(`/training/sessions/${id}/cancel`, { method: 'POST' }),

  /* ---------------- 急救考核 ---------------- */
  quizQuestions: (limit = 10) => apiFetch<{ items: QuizQuestion[] }>(`/quiz/questions?limit=${limit}`),
  quizSubmit: (answers: { questionId: string; index: number }[]) =>
    apiFetch<QuizAttempt>('/quiz/attempts', { method: 'POST', body: { answers } }),
  quizMine: () => apiFetch<{ items: { id: string; score: number; total: number; passed: boolean; createdAt: string }[] }>('/quiz/attempts/mine'),

  /* ---------------- 急救助手 ---------------- */
  assistantStatus: () => apiFetch<{ provider: string; model: string; enabled: boolean }>('/assistant/status'),
  assistantScenarios: () => apiFetch<{ items: AssistantScenario[]; ai: { enabled: boolean; model: string } }>('/assistant/scenarios'),
  assistantAsk: (question: string, history: { role: 'user' | 'bot'; text: string }[] = []) =>
    apiFetch<AssistantReply>('/assistant/ask', { method: 'POST', body: { question, history } }),
  simulations: () => apiFetch<{ items: SimulationItem[]; ai: { enabled: boolean } }>('/assistant/simulations'),
  simulation: (id: string) => apiFetch<SimulationItem & { scene: string; goal: string }>(`/assistant/simulations/${id}`),
  simulationStart: (id: string) => apiFetch<{ runId: string; source: string; turn: SimulationTurn; scenario: SimulationItem }>(`/assistant/simulations/${id}/start`, { method: 'POST' }),
  simulationTurn: (id: string, runId: string, action: string) =>
    apiFetch<{ runId: string; source: string; turn: SimulationTurn }>(`/assistant/simulations/${id}/turn`, { method: 'POST', body: { runId, action } }),

  /* ---------------- 智能设备 ---------------- */
  devices: () => apiFetch<{ mine: DeviceItem[]; shared: DeviceItem[] }>('/devices'),
  deviceBind: (code: string) => apiFetch<{ device: DeviceItem }>('/devices/bind', { method: 'POST', body: { code } }),
  device: (id: string) => apiFetch<DeviceDetail>(`/devices/${id}`),
  deviceUnbind: (id: string) => apiFetch<{ unbound: boolean }>(`/devices/${id}/unbind`, { method: 'POST' }),
  deviceTestAlert: (id: string) => apiFetch<{ eventId: string; status: string }>(`/devices/${id}/test-alert`, { method: 'POST' }),

  adminOverview: () => apiFetch<any>('/admin/overview'),
  adminAudit: () => apiFetch<{ items: any[] }>('/admin/audit')
};

export function showApiError(e: unknown, fallback = '操作失败') {
  const msg = e instanceof ApiError ? e.message : (e as Error)?.message || fallback;
  Alert.alert('提示', msg);
}
