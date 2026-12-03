-- 救在身边 · SQLite 数据库结构
-- 所有时间字段使用 ISO8601 字符串；布尔用 0/1；数组/对象用 *_json 存储。

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  parent_id TEXT,
  level INTEGER NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  center_lat REAL,
  center_lng REAL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  disabled_at TEXT
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  place_id TEXT,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  device_id TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS legal_versions (
  version TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  published_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  version TEXT NOT NULL,
  scope_json TEXT NOT NULL,
  agreed_at TEXT NOT NULL,
  device_hash TEXT
);

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  public_no TEXT NOT NULL,
  source TEXT NOT NULL,
  reporter_id TEXT NOT NULL,
  place_id TEXT NOT NULL,
  lat REAL,
  lng REAL,
  accuracy_m REAL,
  symptoms_json TEXT,
  contact_name TEXT,
  contact_phone TEXT,
  status TEXT NOT NULL,
  consent_version TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  dispatched_at TEXT,
  arrived_at TEXT,
  closed_at TEXT,
  cancel_reason TEXT
);

CREATE TABLE IF NOT EXISTS dispatches (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  vehicle_id TEXT,
  volunteer_id TEXT,
  status TEXT NOT NULL,
  eta_minutes INTEGER,
  accepted_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dispatch_events (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  type TEXT NOT NULL,
  actor_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL
);

-- 现场响应：救护员/管理员反馈无法前往（响应记录见文件末尾 incident_responses）
CREATE TABLE IF NOT EXISTS incident_declines (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL
);

-- 一键电话呼叫记录
CREATE TABLE IF NOT EXISTS call_sessions (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  caller_id TEXT NOT NULL,
  callee_id TEXT,
  callee_name TEXT,
  callee_phone TEXT,
  purpose TEXT,
  status TEXT NOT NULL DEFAULT 'dialed',
  provider TEXT DEFAULT 'system',
  provider_ref TEXT,
  virtual_number TEXT,
  mode TEXT DEFAULT 'system',
  recording INTEGER DEFAULT 0,
  expires_at TEXT,
  recording_url TEXT,
  created_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL,
  name TEXT NOT NULL,
  model TEXT,
  status TEXT NOT NULL,
  battery INTEGER NOT NULL,
  lat REAL,
  lng REAL,
  range_km REAL,
  zone TEXT,
  supplies_json TEXT,
  eta_minutes INTEGER,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicle_commands (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL,
  incident_id TEXT,
  command TEXT NOT NULL,
  status TEXT NOT NULL,
  actor_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  place_id TEXT NOT NULL,
  level TEXT,
  certs_json TEXT,
  status TEXT,
  duty INTEGER NOT NULL DEFAULT 0,
  pending INTEGER NOT NULL DEFAULT 0,
  hours_total REAL NOT NULL DEFAULT 0,
  verified_by TEXT,
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  scheduled_start TEXT,
  scheduled_end TEXT,
  need_count INTEGER NOT NULL DEFAULT 1,
  hours REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open'
);

CREATE TABLE IF NOT EXISTS task_assignments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  volunteer_id TEXT NOT NULL,
  status TEXT NOT NULL,
  accepted_at TEXT,
  checkin_at TEXT,
  checkin_lat REAL,
  checkin_lng REAL,
  completed_at TEXT,
  hours_actual REAL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS aeds (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT,
  hours TEXT,
  status TEXT NOT NULL,
  battery_pct INTEGER,
  electrode_expiry TEXT,
  manager_name TEXT,
  lat REAL,
  lng REAL,
  last_inspection_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS aed_inspections (
  id TEXT PRIMARY KEY,
  aed_id TEXT NOT NULL,
  volunteer_id TEXT,
  result TEXT NOT NULL,
  items_json TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS health_profiles (
  user_id TEXT PRIMARY KEY,
  name TEXT,
  age TEXT,
  blood TEXT,
  allergy TEXT,
  history TEXT,
  meds TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  relation TEXT,
  notify INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT,
  minutes INTEGER,
  steps_json TEXT
);

CREATE TABLE IF NOT EXISTS course_progress (
  user_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS sync_ops (
  idempotency_key TEXT NOT NULL,
  user_id TEXT NOT NULL,
  op_type TEXT,
  payload_hash TEXT,
  response_json TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (idempotency_key, user_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  place_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS device_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  hr REAL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 智能设备中心：可穿戴体征设备、AED 物联网网关、急救车车载终端统一接入。
-- 真实接入方式：设备持有 ingest_token，通过 POST /api/v1/device-ingest 上报遥测与告警。
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  place_id TEXT,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  model TEXT,
  serial_no TEXT,
  status TEXT NOT NULL DEFAULT 'offline',
  battery INTEGER,
  owner_user_id TEXT,
  bind_code TEXT,
  ingest_token TEXT,
  ref_id TEXT,
  meta_json TEXT,
  last_seen_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_devices_owner ON devices (owner_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_devices_place ON devices (place_id, type);
CREATE UNIQUE INDEX IF NOT EXISTS uq_devices_bind_code ON devices (bind_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_devices_token ON devices (ingest_token);

CREATE TABLE IF NOT EXISTS device_telemetry (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  hr REAL,
  spo2 REAL,
  lat REAL,
  lng REAL,
  battery INTEGER,
  payload_json TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_device_tel_device ON device_telemetry (device_id, at);

CREATE TABLE IF NOT EXISTS device_events (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  user_id TEXT,
  level TEXT NOT NULL,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_device_events_device ON device_events (device_id, created_at);

CREATE TABLE IF NOT EXISTS simulation_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  scenario_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  score INTEGER,
  turns_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_simulation_runs_user ON simulation_runs (user_id, created_at);


-- 角色与权限：系统角色固定，自定义角色由平台管理员维护；权限点存库便于后台展示。
CREATE TABLE IF NOT EXISTS roles (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS permissions (
  code TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_code TEXT NOT NULL,
  permission_code TEXT NOT NULL,
  PRIMARY KEY (role_code, permission_code)
);

-- 通知中心：user_id 为空表示按辖区广播（历史数据兼容）。
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  place_id TEXT,
  type TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  body TEXT,
  entity_type TEXT,
  entity_id TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  platform TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicle_positions (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL,
  lat REAL,
  lng REAL,
  battery INTEGER,
  source TEXT,
  created_at TEXT NOT NULL
);

-- 培训报名：期次与报名记录
CREATE TABLE IF NOT EXISTS training_sessions (
  id TEXT PRIMARY KEY,
  place_id TEXT,
  title TEXT NOT NULL,
  category TEXT,
  description TEXT,
  teacher TEXT,
  location TEXT,
  starts_at TEXT,
  ends_at TEXT,
  signup_deadline TEXT,
  quota INTEGER NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS training_enrollments (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'enrolled',
  enrolled_at TEXT NOT NULL,
  completed_at TEXT,
  note TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_training_enrollment ON training_enrollments (session_id, user_id);

-- 急救知识题库与考核记录
CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY,
  category TEXT,
  question TEXT NOT NULL,
  options_json TEXT NOT NULL,
  answer_index INTEGER NOT NULL,
  explanation TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  passed INTEGER NOT NULL,
  detail_json TEXT,
  created_at TEXT NOT NULL
);

-- 首页公告
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  place_id TEXT,
  title TEXT NOT NULL,
  body TEXT,
  level TEXT NOT NULL DEFAULT 'info',
  pinned INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

-- 急救助手问答记录（便于后台了解高频问题）
CREATE TABLE IF NOT EXISTS assistant_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  question TEXT NOT NULL,
  matched TEXT,
  created_at TEXT NOT NULL
);

-- 救护员认证申请（含证件信息与照片）
CREATE TABLE IF NOT EXISTS rescuer_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  place_id TEXT NOT NULL,
  real_name TEXT NOT NULL,
  phone TEXT,
  cert_type TEXT,
  cert_no TEXT,
  cert_issuer TEXT,
  cert_image TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  review_note TEXT,
  reviewer_id TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT
);

-- 求救分级通知任务：15 秒无人响应后扩大到 2000 米
CREATE TABLE IF NOT EXISTS incident_alert_jobs (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  phase INTEGER NOT NULL,
  radius_m INTEGER,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  notified_json TEXT,
  created_at TEXT NOT NULL
);

-- 救护员/管理员对事件的响应记录
CREATE TABLE IF NOT EXISTS incident_responses (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_place ON notifications (place_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_incidents_place ON incidents (place_id, created_at);
CREATE INDEX IF NOT EXISTS idx_positions_vehicle ON vehicle_positions (vehicle_id, created_at);
CREATE INDEX IF NOT EXISTS idx_training_sessions_deadline ON training_sessions (signup_deadline);
CREATE INDEX IF NOT EXISTS idx_training_enroll_user ON training_enrollments (user_id, enrolled_at);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_announcements_created ON announcements (created_at);
CREATE INDEX IF NOT EXISTS idx_rescuer_app_status ON rescuer_applications (status, created_at);
CREATE INDEX IF NOT EXISTS idx_alert_jobs_due ON incident_alert_jobs (status, due_at);
CREATE INDEX IF NOT EXISTS idx_incident_responses_incident ON incident_responses (incident_id, created_at);
