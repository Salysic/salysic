'use strict';
const fs = require('fs');
const path = require('path');
const util = require('./util');

/* ------------------------------------------------------------------ *
 * 数据库适配层：生产 PostgreSQL（DATABASE_URL），本地/测试 SQLite
 * 统一使用 ? 占位符；PostgreSQL 自动转换为 $1..$n
 * ------------------------------------------------------------------ */
let driver = null;
let sqlitePath = process.env.SQLITE_PATH || path.join(__dirname, '..', 'data', 'jiu.db');

function isPg() { return !!process.env.DATABASE_URL; }

function makePg() {
  const { Pool } = require('pg');
  const rawUrl = process.env.DATABASE_URL;
  const wantSsl = /sslmode=(require|verify-ca|verify-full|prefer)/.test(rawUrl);
  const url = rawUrl
    .replace(/([?&])sslmode=[^&]*/g, '$1')
    .replace(/([?&])uselibpqcompat=[^&]*/g, '$1')
    .replace(/[?&]$/, '');
  const pool = new Pool({
    connectionString: url,
    ssl: wantSsl ? { rejectUnauthorized: false } : undefined,
    max: 8
  });
  const conv = (sql) => {
    let i = 0;
    return sql.replace(/\?/g, () => '$' + (++i));
  };
  return {
    kind: 'postgres',
    async query(sql, params) {
      const r = await pool.query(conv(sql), params || []);
      return r.rows;
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async close() { await pool.end(); }
  };
}

function makeSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
  const db = new DatabaseSync(sqlitePath);
  db.exec('PRAGMA journal_mode = WAL;');
  return {
    kind: 'sqlite',
    async query(sql, params) {
      const stmt = db.prepare(sql);
      if (/^\s*(select|with|pragma)/i.test(sql)) {
        return stmt.all(...(params || []));
      }
      stmt.run(...(params || []));
      return [];
    },
    async exec(sql) { db.exec(sql); },
    async close() { db.close(); }
  };
}

function driverInit() {
  if (!driver) driver = isPg() ? makePg() : makeSqlite();
  return driver;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT, email TEXT,
    password_hash TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS roles (
    code TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
    is_system INTEGER NOT NULL DEFAULT 0, permissions TEXT NOT NULL DEFAULT '[]')`,
  `CREATE TABLE IF NOT EXISTS user_roles (
    user_id TEXT NOT NULL, role TEXT NOT NULL, place_id TEXT)`,
  `CREATE TABLE IF NOT EXISTS auth_tokens (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS places (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT, parent_id TEXT,
    level INTEGER NOT NULL DEFAULT 1, center_lat REAL, center_lng REAL)`,
  `CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY, public_no TEXT NOT NULL, status TEXT NOT NULL,
    place_id TEXT, place_name TEXT, reporter_id TEXT,
    contact_name TEXT, contact_phone TEXT, symptoms TEXT NOT NULL DEFAULT '[]',
    lat REAL, lng REAL, accuracy REAL, source TEXT,
    created_at TEXT NOT NULL, dispatched_at TEXT, arrived_at TEXT, closed_at TEXT,
    responder_id TEXT, responder_at TEXT, cancel_reason TEXT,
    dispatch_vehicle_id TEXT, dispatch_volunteer_id TEXT,
    dispatch_status TEXT, eta_minutes INTEGER)`,
  `CREATE TABLE IF NOT EXISTS incident_events (
    id TEXT PRIMARY KEY, incident_id TEXT NOT NULL, seq INTEGER NOT NULL,
    type TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '{}', at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS incident_responses (
    incident_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT,
    note TEXT, at TEXT NOT NULL, PRIMARY KEY (incident_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS incident_declines (
    incident_id TEXT NOT NULL, user_id TEXT NOT NULL, reason TEXT,
    at TEXT NOT NULL, PRIMARY KEY (incident_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS incident_calls (
    id TEXT PRIMARY KEY, incident_id TEXT NOT NULL, caller_id TEXT,
    callee_id TEXT, caller_name TEXT, callee_name TEXT, purpose TEXT,
    mode TEXT, virtual_number TEXT, at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS vehicles (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, model TEXT, place_id TEXT,
    place_name TEXT, status TEXT NOT NULL DEFAULT 'patrol', battery INTEGER NOT NULL DEFAULT 100,
    range_km REAL NOT NULL DEFAULT 80, zone TEXT, lat REAL, lng REAL,
    supplies TEXT NOT NULL DEFAULT '{}', last_seen_at TEXT, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS vehicle_commands (
    id TEXT PRIMARY KEY, vehicle_id TEXT NOT NULL, command TEXT NOT NULL,
    by_user TEXT, at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS volunteers (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, place_id TEXT, place_name TEXT,
    level TEXT NOT NULL DEFAULT '初级救护员', status TEXT NOT NULL DEFAULT 'offline',
    duty INTEGER NOT NULL DEFAULT 0, pending INTEGER NOT NULL DEFAULT 1,
    hours REAL NOT NULL DEFAULT 0, certs TEXT NOT NULL DEFAULT '[]',
    lat REAL, lng REAL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT, place_id TEXT,
    place_name TEXT, start_at TEXT, end_at TEXT, need_count INTEGER NOT NULL DEFAULT 1,
    hours REAL NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS task_assignments (
    id TEXT PRIMARY KEY, task_id TEXT NOT NULL, volunteer_id TEXT NOT NULL,
    user_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'accepted',
    accepted_at TEXT, checkin_at TEXT, completed_at TEXT, hours REAL)`,
  `CREATE TABLE IF NOT EXISTS aeds (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, place_id TEXT, place_name TEXT,
    address TEXT, hours TEXT, status TEXT NOT NULL DEFAULT 'pending',
    battery INTEGER NOT NULL DEFAULT 100, electrode_expiry TEXT, manager TEXT,
    lat REAL, lng REAL, last_inspection_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS aed_inspections (
    id TEXT PRIMARY KEY, aed_id TEXT NOT NULL, result TEXT NOT NULL,
    items TEXT NOT NULL DEFAULT '[]', volunteer_name TEXT, user_id TEXT, at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, place_id TEXT, place_name TEXT, type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'offline', battery INTEGER, model TEXT,
    serial_no TEXT, ref_id TEXT, owner_user_id TEXT, bind_code TEXT,
    ingest_token TEXT, last_seen_at TEXT, meta TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS device_telemetry (
    id TEXT PRIMARY KEY, device_id TEXT NOT NULL, hr INTEGER, spo2 INTEGER,
    battery INTEGER, lat REAL, lng REAL, at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS device_events (
    id TEXT PRIMARY KEY, device_id TEXT NOT NULL, type TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info', message TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT,
    level TEXT NOT NULL DEFAULT 'info', type TEXT, entity_type TEXT,
    entity_id TEXT, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT, level TEXT NOT NULL DEFAULT 'info',
    pinned INTEGER NOT NULL DEFAULT 0, place_id TEXT, expires_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS legal_versions (
    version TEXT PRIMARY KEY, body TEXT NOT NULL, published_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS consents (
    user_id TEXT NOT NULL, version TEXT NOT NULL, scope TEXT,
    agreed_at TEXT NOT NULL, PRIMARY KEY (user_id, version))`,
  `CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT, minutes INTEGER,
    steps TEXT NOT NULL DEFAULT '[]', sort INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS course_progress (
    user_id TEXT NOT NULL, course_id TEXT NOT NULL, progress INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL, PRIMARY KEY (user_id, course_id))`,
  `CREATE TABLE IF NOT EXISTS quiz_questions (
    id TEXT PRIMARY KEY, category TEXT, question TEXT NOT NULL,
    options TEXT NOT NULL DEFAULT '[]', answer_index INTEGER NOT NULL DEFAULT 0,
    explanation TEXT)`,
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, score INTEGER NOT NULL,
    total INTEGER NOT NULL, passed INTEGER NOT NULL, detail TEXT,
    answers TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS training_sessions (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT, place_id TEXT,
    place_name TEXT, description TEXT, teacher TEXT, location TEXT,
    starts_at TEXT, ends_at TEXT, signup_deadline TEXT, quota INTEGER NOT NULL DEFAULT 30,
    status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS training_enrollments (
    id TEXT PRIMARY KEY, session_id TEXT NOT NULL, user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'enrolled', enrolled_at TEXT NOT NULL, completed_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS rescuer_applications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, real_name TEXT, phone TEXT,
    place_id TEXT, place_name TEXT, cert_type TEXT, cert_no TEXT, cert_issuer TEXT,
    cert_image TEXT, status TEXT NOT NULL DEFAULT 'pending', review_note TEXT,
    reviewer_id TEXT, created_at TEXT NOT NULL, reviewed_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS health_records (
    user_id TEXT PRIMARY KEY, name TEXT, age TEXT, blood TEXT, allergy TEXT,
    history TEXT, meds TEXT, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
    relation TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_tokens (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token TEXT NOT NULL,
    platform TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY, user_id TEXT, user_name TEXT, action TEXT NOT NULL,
    entity TEXT, entity_id TEXT, place_id TEXT, payload TEXT, at TEXT NOT NULL)`
];

const MODULES = [
  { name: '调度总览', permissions: [
    { code: 'dashboard.view', name: '查看调度总览' }] },
  { name: '急救事件', permissions: [
    { code: 'incident.view', name: '查看急救事件' },
    { code: 'incident.dispatch', name: '派车与指派志愿者' },
    { code: 'incident.close', name: '结案与取消' },
    { code: 'incident.export', name: '导出事件 CSV' }] },
  { name: '车辆资源', permissions: [
    { code: 'vehicle.view', name: '查看车辆' },
    { code: 'vehicle.edit', name: '新增 / 编辑车辆' },
    { code: 'vehicle.command', name: '下发车辆指令' }] },
  { name: '志愿者', permissions: [
    { code: 'volunteer.view', name: '查看志愿者' },
    { code: 'volunteer.verify', name: '审核志愿者资质' },
    { code: 'volunteer.edit', name: '编辑志愿者档案' }] },
  { name: '服务任务', permissions: [
    { code: 'task.view', name: '查看任务' },
    { code: 'task.manage', name: '发布 / 编辑任务' }] },
  { name: 'AED 设备', permissions: [
    { code: 'aed.view', name: '查看 AED' },
    { code: 'aed.edit', name: '新增 / 编辑 AED' },
    { code: 'aed.inspect', name: '登记巡检' }] },
  { name: '智能设备', permissions: [
    { code: 'device.view', name: '查看智能设备' },
    { code: 'device.manage', name: '接入 / 管理智能设备' }] },
  { name: '培训管理', permissions: [
    { code: 'training.view', name: '查看培训' },
    { code: 'training.manage', name: '发布 / 管理培训' }] },
  { name: '内容运营', permissions: [
    { code: 'announcement.manage', name: '发布公告' },
    { code: 'quiz.view', name: '查看题库与成绩' },
    { code: 'quiz.manage', name: '维护题库' }] },
  { name: '组织架构', permissions: [
    { code: 'place.view', name: '查看辖区' },
    { code: 'place.manage', name: '管理辖区' }] },
  { name: '用户与角色', permissions: [
    { code: 'user.view', name: '查看用户' },
    { code: 'user.manage', name: '管理用户账号' },
    { code: 'role.view', name: '查看角色权限' },
    { code: 'role.manage', name: '管理角色权限' }] },
  { name: '通知与审计', permissions: [
    { code: 'notification.view', name: '查看通知' },
    { code: 'notification.send', name: '发送通知' },
    { code: 'audit.view', name: '查看审计日志' }] },
  { name: '系统设置', permissions: [
    { code: 'setting.manage', name: '管理系统设置' }] }
];

const ALL_PERMISSIONS = MODULES.flatMap((m) => m.permissions.map((p) => p.code));
const VIEW_PERMISSIONS = ALL_PERMISSIONS.filter((p) => /\.(view|inspect)$/.test(p));

const DEFAULT_ROLES = [
  { code: 'platform_admin', name: '平台管理员', description: '全平台数据与全部管理权限', permissions: ALL_PERMISSIONS },
  { code: 'region_admin', name: '区域管理员', description: '所属区域事件、资源与人员管理', permissions: ALL_PERMISSIONS.filter((p) => !['role.manage', 'place.manage', 'setting.manage'].includes(p)) },
  { code: 'org_admin', name: '机构管理员', description: '机构内事件、资源与培训管理', permissions: ALL_PERMISSIONS.filter((p) => !['role.manage', 'place.manage', 'setting.manage', 'user.manage', 'incident.export'].includes(p)) },
  { code: 'dispatcher', name: '调度员', description: '接警、派车与现场调度', permissions: ['dashboard.view', 'incident.view', 'incident.dispatch', 'incident.close', 'incident.export', 'vehicle.view', 'vehicle.command', 'volunteer.view', 'task.view', 'aed.view', 'device.view', 'training.view', 'quiz.view', 'notification.view', 'audit.view', 'place.view'] },
  { code: 'citizen', name: '居民', description: '使用呼救、学习与健康档案等居民功能', permissions: [] },
  { code: 'volunteer', name: '志愿者', description: '接收附近呼救并参与服务任务', permissions: [] }
];

const COURSES = [
  { id: 'c-cpr', title: '成人心肺复苏（CPR）', category: '基础急救', minutes: 8, steps: [
    '确认现场安全，轻拍患者双肩并大声呼唤，判断意识。',
    '观察胸廓起伏 5–10 秒，判断是否有正常呼吸。',
    '如无反应且无正常呼吸，立即拨打 120，并请人取来 AED。',
    '将患者仰卧于坚硬平面，双手交叠放在两乳头连线中点。',
    '双臂伸直，用上身力量垂直下压，深度 5–6 厘米，频率 100–120 次/分。',
    '每 30 次按压后给予 2 次人工呼吸，持续循环直到专业救援到达。'
  ] },
  { id: 'c-aed', title: 'AED 自动体外除颤器使用', category: '基础急救', minutes: 5, steps: [
    '打开 AED 电源，按语音提示操作。',
    '解开患者上衣，擦干胸部皮肤，贴上两片电极片。',
    '将电极片插头插入 AED，机器自动分析心律，此时所有人不要接触患者。',
    '若提示需要电击，确认无人接触后按下放电键。',
    '电击后立即继续心肺复苏，2 分钟后 AED 会再次提示分析。'
  ] },
  { id: 'c-choke', title: '气道异物梗阻急救', category: '意外伤害', minutes: 6, steps: [
    '询问患者是否被异物卡住，若患者能咳嗽发声，鼓励其用力咳嗽。',
    '若患者无法说话、面色发绀，立即让其身体前倾，拍摄背部 5 次。',
    '背部拍击无效时，采用腹部冲击（海姆立克法）5 次，交替进行。',
    '患者失去意识时，立即拨打 120 并开始心肺复苏。',
    '一岁以下婴儿采用背部拍击与胸部按压，禁止腹部冲击。'
  ] },
  { id: 'c-bleed', title: '外伤止血与包扎', category: '意外伤害', minutes: 7, steps: [
    '戴手套或用干净塑料袋隔离，避免直接接触血液。',
    '用无菌敷料或干净布料直接压迫伤口止血，保持 5–10 分钟。',
    '出血不止时在原敷料上叠加加压包扎，不要反复揭开查看。',
    '四肢大出血可使用止血带，并记录使用时间。',
    '包扎后观察末梢循环，出现苍白、发凉需适当放松。'
  ] },
  { id: 'c-burn', title: '烧烫伤现场处理', category: '意外伤害', minutes: 5, steps: [
    '迅速脱离热源，用流动冷水持续冲洗伤处 15–20 分钟。',
    '小心去除伤处附近衣物与饰品，粘连处不要强行撕扯。',
    '用干净敷料或保鲜膜覆盖创面，避免涂抹牙膏、酱油等。',
    '出现水泡不要自行挑破，大面积或面部烧伤立即就医。',
    '严重烧伤拨打 120，注意保暖并监测呼吸。'
  ] },
  { id: 'c-fracture', title: '骨折与扭伤固定', category: '意外伤害', minutes: 6, steps: [
    '怀疑骨折时不要随意搬动伤肢，先固定再转运。',
    '就地取材用木板、硬纸板等固定，固定范围超过上下两个关节。',
    '固定时垫软物保护皮肤，松紧以能插入一指为宜。',
    '扭伤后 48 小时内遵循休息、冰敷、加压、抬高的原则。',
    '开放性骨折用干净敷料覆盖伤口，立即拨打 120。'
  ] }
];

const QUIZ = [
  { category: '基础急救', question: '成人心肺复苏的胸外按压深度应达到多少？', options: ['2–3 厘米', '5–6 厘米', '8–10 厘米', '越深越好'], answerIndex: 1, explanation: '成人胸外按压深度为 5–6 厘米，按压频率 100–120 次/分。' },
  { category: '基础急救', question: '成人心肺复苏按压与人工呼吸的比例是？', options: ['15:2', '30:2', '10:1', '5:1'], answerIndex: 1, explanation: '单人及双人成人心肺复苏均采用 30 次按压配合 2 次人工呼吸。' },
  { category: 'AED', question: 'AED 分析心律时，正确的做法是？', options: ['继续按压', '所有人离开患者身体', '给患者喂水', '取下电极片'], answerIndex: 1, explanation: '分析及放电时任何人不得接触患者，避免干扰分析与触电。' },
  { category: '气道异物', question: '成人气道异物梗阻且无法发声时，应首先？', options: ['立即喂水', '背部拍击 5 次', '让患者平躺', '等待自行缓解'], answerIndex: 1, explanation: '先让患者前倾并给予 5 次背部拍击，无效再行腹部冲击。' },
  { category: '气道异物', question: '一岁以下婴儿气道梗阻时，禁止使用哪种方法？', options: ['背部拍击', '胸部按压', '腹部冲击', '呼叫 120'], answerIndex: 2, explanation: '婴儿内脏脆弱，禁止腹部冲击，应采用背部拍击与胸部按压。' },
  { category: '外伤止血', question: '四肢大出血使用止血带时，应特别注意？', options: ['越紧越好', '记录使用时间', '直接绑在关节上', '每 10 分钟松开一次'], answerIndex: 1, explanation: '使用止血带必须记录时间，避免长时间缺血造成肢体坏死。' },
  { category: '烧烫伤', question: '烧烫伤后现场处理的第一步是？', options: ['涂抹牙膏', '刺破水泡', '流动冷水冲洗 15–20 分钟', '立即包扎'], answerIndex: 2, explanation: '尽快用流动冷水冲洗降温，可减轻组织损伤。' },
  { category: '骨折固定', question: '骨折固定时，夹板应固定到什么范围？', options: ['仅骨折处', '超过上下两个关节', '只固定近端关节', '不需要固定'], answerIndex: 1, explanation: '固定范围需超过骨折上下两个关节，才能有效限制活动。' },
  { category: '急救常识', question: '发现有人倒地无反应且无正常呼吸，应首先？', options: ['拍照记录', '拨打 120 并开始心肺复苏', '扶起来喂水', '等待家属到来'], answerIndex: 1, explanation: '立即呼叫 120，同时开始心肺复苏并尽快取得 AED。' },
  { category: '急救常识', question: '急救现场首要原则是？', options: ['先救人再说', '确保现场环境安全', '先找证人', '先移动伤员'], answerIndex: 1, explanation: '施救前必须确认现场安全，避免造成二次伤害。' }
];

const DEFAULT_LEGAL = `欢迎使用「救在身边」急救互助平台。

一、平台提供呼救与急救信息辅助服务，紧急情况下请第一时间拨打 120。
二、呼救时平台会收集您的位置、联系方式与健康档案，用于调度救援人员与志愿者。
三、您授权平台在紧急情况下向附近救护员展示必要的健康信息。
四、平台不会将您的个人信息用于与急救无关的用途。
五、您可随时在「我的」中管理紧急联系人与健康档案。

继续使用即表示您已阅读并同意本协议。`;

async function resetDatabase(db) {
  if (db.kind === 'postgres') {
    try {
      await db.exec('DROP SCHEMA IF EXISTS public CASCADE');
      await db.exec('CREATE SCHEMA public');
      console.log('[db] 已重置 public schema');
      return;
    } catch (e) {
      console.warn('[db] 重置 schema 失败，改为逐表删除：', e.message);
    }
  }
  let tables = [];
  if (db.kind === 'postgres') {
    tables = await db.query(`SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'`);
  } else {
    tables = await db.query(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`);
  }
  for (const t of tables) {
    const name = t.name;
    if (!/^[a-zA-Z0-9_]+$/.test(name)) continue;
    try { await db.exec(`DROP TABLE IF EXISTS "${name}" CASCADE`); } catch (e) { try { await db.exec(`DROP TABLE IF EXISTS "${name}"`); } catch (e2) { /* ignore */ } }
  }
}

async function migrate(db) {
  if (process.env.RESET_DB === '1') {
    console.log('[db] RESET_DB=1，清空现有数据表');
    await resetDatabase(db);
  }
  for (const sql of SCHEMA) await db.exec(sql);
}

async function getSetting(key, fallback) {
  const db = driverInit();
  const rows = await db.query('SELECT value FROM settings WHERE key = ?', [key]);
  if (!rows.length) return fallback;
  return util.parseJson(rows[0].value, fallback);
}
async function setSetting(key, value) {
  const db = driverInit();
  const exists = await db.query('SELECT key FROM settings WHERE key = ?', [key]);
  const raw = JSON.stringify(value);
  if (exists.length) await db.query('UPDATE settings SET value = ? WHERE key = ?', [raw, key]);
  else await db.query('INSERT INTO settings (key, value) VALUES (?, ?)', [key, raw]);
}

async function seed() {
  const db = driverInit();
  const seeded = await getSetting('seeded', false);
  if (seeded) return;

  for (const r of DEFAULT_ROLES) {
    const found = await db.query('SELECT code FROM roles WHERE code = ?', [r.code]);
    if (!found.length) {
      await db.query('INSERT INTO roles (code, name, description, is_system, permissions) VALUES (?, ?, ?, ?, ?)',
        [r.code, r.name, r.description, 1, JSON.stringify(r.permissions)]);
    }
  }

  const placeCount = await db.query('SELECT id FROM places LIMIT 1');
  if (!placeCount.length) {
    const places = [
      ['p-ty', '塔元庄村', 'village', null, 4, 38.0521, 114.4698],
      ['p-yg', '石家庄·阳光社区', 'community', null, 4, 38.0425, 114.5140],
      ['p-jm', '石家庄·河北经贸大学', 'campus', null, 4, 38.0367, 114.5285]
    ];
    for (const p of places) {
      await db.query('INSERT INTO places (id, name, type, parent_id, level, center_lat, center_lng) VALUES (?, ?, ?, ?, ?, ?, ?)', p);
    }
  }

  const adminPhone = process.env.ADMIN_PHONE || '13800000000';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const userCount = await db.query('SELECT id FROM users LIMIT 1');
  if (!userCount.length) {
    await db.query('INSERT INTO users (id, name, phone, email, password_hash, disabled, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
      ['u-admin', '平台管理员', adminPhone, 'admin@jiujiu.local', util.hashPassword(adminPassword), util.nowIso()]);
    await db.query('INSERT INTO user_roles (user_id, role, place_id) VALUES (?, ?, ?)', ['u-admin', 'platform_admin', null]);
  }

  if (!(await db.query('SELECT id FROM courses LIMIT 1')).length) {
    let sort = 0;
    for (const c of COURSES) {
      await db.query('INSERT INTO courses (id, title, category, minutes, steps, sort) VALUES (?, ?, ?, ?, ?, ?)',
        [c.id, c.title, c.category, c.minutes, JSON.stringify(c.steps), sort++]);
    }
  }
  if (!(await db.query('SELECT id FROM quiz_questions LIMIT 1')).length) {
    for (let i = 0; i < QUIZ.length; i++) {
      const q = QUIZ[i];
      await db.query('INSERT INTO quiz_questions (id, category, question, options, answer_index, explanation) VALUES (?, ?, ?, ?, ?, ?)',
        ['q-' + (i + 1), q.category, q.question, JSON.stringify(q.options), q.answerIndex, q.explanation]);
    }
  }
  const legal = await db.query('SELECT version FROM legal_versions LIMIT 1');
  if (!legal.length) {
    await db.query('INSERT INTO legal_versions (version, body, published_at) VALUES (?, ?, ?)', ['1.0', DEFAULT_LEGAL, util.nowIso()]);
  }
  await setSetting('organizationName', '救在身边');
  await setSetting('pushEnabled', true);
  await setSetting('amapKey', process.env.AMAP_KEY || '');
  await setSetting('amapSecurityCode', process.env.AMAP_SECURITY_CODE || '');
  await setSetting('ai', {
    provider: 'deepseek',
    baseUrl: process.env.AI_BASE_URL || 'https://api.deepseek.com',
    model: process.env.AI_MODEL || 'deepseek-chat',
    apiKey: process.env.DEEPSEEK_API_KEY || ''
  });
  await setSetting('seeded', true);
  console.log('[db] 初始化完成：权限、角色、管理员与基础内容已就绪');
}

async function init() {
  const db = driverInit();
  await migrate(db);
  await seed();
  return db;
}

module.exports = {
  init, driverInit, getSetting, setSetting,
  MODULES, ALL_PERMISSIONS, VIEW_PERMISSIONS, DEFAULT_ROLES
};
