CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES places(id),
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
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL,
  place_id TEXT REFERENCES places(id),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  device_id TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS legal_versions (
  version TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  published_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  version TEXT NOT NULL,
  scope_json TEXT NOT NULL,
  agreed_at TEXT NOT NULL,
  device_hash TEXT
);

CREATE TABLE IF NOT EXISTS health_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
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
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  relation TEXT,
  notify INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id),
  name TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  battery INTEGER NOT NULL,
  lat REAL,
  lng REAL,
  range_km INTEGER,
  zone TEXT,
  supplies_json TEXT NOT NULL,
  eta_minutes INTEGER,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  public_no TEXT UNIQUE NOT NULL,
  source TEXT NOT NULL,
  reporter_id TEXT REFERENCES users(id),
  place_id TEXT NOT NULL REFERENCES places(id),
  lat REAL,
  lng REAL,
  accuracy_m REAL,
  symptoms_json TEXT NOT NULL,
  contact_name TEXT,
  contact_phone TEXT,
  status TEXT NOT NULL,
  consent_version TEXT,
  cancel_reason TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  dispatched_at TEXT,
  arrived_at TEXT,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS dispatches (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL REFERENCES incidents(id),
  vehicle_id TEXT REFERENCES vehicles(id),
  volunteer_id TEXT REFERENCES volunteers(id),
  status TEXT NOT NULL,
  eta_minutes INTEGER,
  accepted_at TEXT,
  arrived_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dispatch_events (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL REFERENCES incidents(id),
  seq INTEGER NOT NULL,
  type TEXT NOT NULL,
  actor_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicle_commands (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
  incident_id TEXT,
  command TEXT NOT NULL,
  status TEXT NOT NULL,
  actor_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  place_id TEXT NOT NULL REFERENCES places(id),
  level TEXT NOT NULL,
  certs_json TEXT NOT NULL,
  status TEXT NOT NULL,
  duty INTEGER NOT NULL DEFAULT 0,
  pending INTEGER NOT NULL DEFAULT 0,
  hours_total REAL NOT NULL DEFAULT 0,
  verified_by TEXT,
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id),
  title TEXT NOT NULL,
  description TEXT,
  scheduled_start TEXT,
  scheduled_end TEXT,
  need_count INTEGER NOT NULL DEFAULT 1,
  hours REAL NOT NULL,
  status TEXT NOT NULL,
  created_by TEXT
);

CREATE TABLE IF NOT EXISTS task_assignments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  volunteer_id TEXT NOT NULL REFERENCES volunteers(id),
  status TEXT NOT NULL,
  accepted_at TEXT,
  checkin_at TEXT,
  checkin_lat REAL,
  checkin_lng REAL,
  completed_at TEXT,
  hours_actual REAL,
  note TEXT,
  UNIQUE (task_id, volunteer_id)
);

CREATE TABLE IF NOT EXISTS aeds (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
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
  aed_id TEXT NOT NULL REFERENCES aeds(id),
  volunteer_id TEXT REFERENCES volunteers(id),
  result TEXT NOT NULL,
  items_json TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT,
  minutes INTEGER,
  steps_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS course_progress (
  user_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS sync_ops (
  idempotency_key TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  op_type TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  response_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  place_id TEXT,
  meta_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS device_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  hr INTEGER,
  status TEXT NOT NULL,
  incident_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_incidents_place ON incidents(place_id, created_at);
CREATE INDEX IF NOT EXISTS idx_vehicles_place ON vehicles(place_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_place ON tasks(place_id, status);
CREATE INDEX IF NOT EXISTS idx_aeds_place ON aeds(place_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
