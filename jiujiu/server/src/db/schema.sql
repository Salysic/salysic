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

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_place ON notifications (place_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_incidents_place ON incidents (place_id, created_at);
CREATE INDEX IF NOT EXISTS idx_positions_vehicle ON vehicle_positions (vehicle_id, created_at);
