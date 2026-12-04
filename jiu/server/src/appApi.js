'use strict';
const express = require('express');
const dbmod = require('./db');
const util = require('./util');
const auth = require('./auth');
const ai = require('./ai');
const bus = require('./bus');

const router = express.Router();
const db = () => dbmod.driverInit();

const DEVICE_TYPE_LABEL = { wearable: '可穿戴设备', aed: 'AED 物联网', vehicle: '车载终端', gateway: '急救网关' };
const DEVICE_STATUS_LABEL = { online: '在线', offline: '离线', alarm: '告警', maintenance: '维护中' };
const INCIDENT_STATUS_LABEL = { created: '待响应', alerting: '扩面通知中', dispatched: '已派车', enroute: '赶往现场', arrived: '已到场', closed: '已结案', cancelled: '已取消' };

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ok = (res, data, status) => res.status(status || 200).json({ ok: true, data });
const fail = (res, status, code, message) => res.status(status).json({ ok: false, code, message });

function distanceMeters(a, b) {
  if (!a || !b || a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)));
}

async function nearestPlace(lat, lng) {
  const rows = await db().query('SELECT * FROM places');
  if (!rows.length) return null;
  let best = rows[0];
  let bestD = Infinity;
  for (const p of rows) {
    const d = distanceMeters({ lat, lng }, { lat: p.center_lat, lng: p.center_lng });
    if (d != null && d < bestD) { bestD = d; best = p; }
  }
  return best;
}

async function placeOfUser(user) {
  if (user.placeIds && user.placeIds.length) {
    const rows = await db().query('SELECT * FROM places WHERE id = ?', [user.placeIds[0]]);
    if (rows.length) return rows[0];
  }
  const rows = await db().query('SELECT * FROM places ORDER BY level DESC LIMIT 1');
  return rows.length ? rows[0] : null;
}

function baseIncident(inc) {
  return {
    id: inc.id, publicNo: inc.public_no, status: inc.status,
    statusLabel: INCIDENT_STATUS_LABEL[inc.status] || inc.status,
    place: inc.place_name || '未知地点',
    placeId: inc.place_id,
    contact: { name: inc.contact_name || '', phone: inc.contact_phone || '' },
    symptoms: util.parseJson(inc.symptoms, []),
    createdAt: inc.created_at, dispatchedAt: inc.dispatched_at,
    arrivedAt: inc.arrived_at, closedAt: inc.closed_at
  };
}

async function incidentDetail(inc) {
  const detail = baseIncident(inc);
  const [events, responses, declines, calls] = await Promise.all([
    db().query('SELECT * FROM incident_events WHERE incident_id = ? ORDER BY seq ASC', [inc.id]),
    db().query('SELECT ir.*, u.name FROM incident_responses ir LEFT JOIN users u ON u.id = ir.user_id WHERE ir.incident_id = ? ORDER BY ir.at ASC', [inc.id]),
    db().query('SELECT d.*, u.name FROM incident_declines d LEFT JOIN users u ON u.id = d.user_id WHERE d.incident_id = ? ORDER BY d.at ASC', [inc.id]),
    db().query('SELECT * FROM incident_calls WHERE incident_id = ? ORDER BY at ASC', [inc.id])
  ]);
  const reporter = inc.reporter_id ? await db().query('SELECT name, phone FROM users WHERE id = ?', [inc.reporter_id]) : [];
  const responder = inc.responder_id ? await db().query('SELECT name, phone FROM users WHERE id = ?', [inc.responder_id]) : [];
  let vehicle = null;
  if (inc.dispatch_vehicle_id) {
    const v = await db().query('SELECT * FROM vehicles WHERE id = ?', [inc.dispatch_vehicle_id]);
    if (v.length) vehicle = v[0];
  }
  let volunteer = null;
  if (inc.dispatch_volunteer_id) {
    const v = await db().query('SELECT vo.*, u.name FROM volunteers vo LEFT JOIN users u ON u.id = vo.user_id WHERE vo.id = ?', [inc.dispatch_volunteer_id]);
    if (v.length) volunteer = v[0];
  }
  detail.reporter = reporter.length ? { id: inc.reporter_id, name: reporter[0].name } : null;
  detail.responder = responder.length ? { name: responder[0].name } : null;
  detail.responderAt = inc.responder_at;
  detail.timeline = events.map((e) => ({
    seq: e.seq, type: e.type, at: e.at, payload: util.parseJson(e.payload, {})
  }));
  detail.responses = responses.map((r) => ({ userId: r.user_id, name: r.name || '救护员', kind: r.kind || 'volunteer', note: r.note || '', at: r.at }));
  detail.declines = declines.map((r) => ({ userId: r.user_id, name: r.name || '救护员', reason: r.reason || '', at: r.at }));
  detail.calls = calls.map((c) => ({ id: c.id, callerName: c.caller_name, calleeName: c.callee_name, purpose: c.purpose, at: c.at }));
  detail.dispatch = vehicle ? {
    status: inc.dispatch_status || 'dispatched',
    vehicle: {
      id: vehicle.id, name: vehicle.name, battery: vehicle.battery,
      supplies: util.parseJson(vehicle.supplies, {})
    },
    volunteer: volunteer ? { id: volunteer.id, name: volunteer.name || '志愿者', level: volunteer.level } : null,
    etaMinutes: inc.eta_minutes != null ? inc.eta_minutes : null
  } : null;
  detail.durationMinutes = inc.closed_at
    ? Math.max(1, Math.round((new Date(inc.closed_at) - new Date(inc.created_at)) / 60000))
    : Math.max(0, Math.round((Date.now() - new Date(inc.created_at)) / 60000));
  return detail;
}

async function addEvent(incidentId, type, payload) {
  const rows = await db().query('SELECT seq FROM incident_events WHERE incident_id = ? ORDER BY seq DESC LIMIT 1', [incidentId]);
  const seq = rows.length ? Number(rows[0].seq) + 1 : 1;
  await db().query('INSERT INTO incident_events (id, incident_id, seq, type, payload, at) VALUES (?, ?, ?, ?, ?, ?)',
    [util.uid('evt'), incidentId, seq, type, JSON.stringify(payload || {}), util.nowIso()]);
  bus.emit('incident.updated', { incidentId });
}

async function getIncident(id) {
  const rows = await db().query('SELECT * FROM incidents WHERE id = ?', [id]);
  return rows.length ? rows[0] : null;
}

function userBrief(user) {
  return { id: user.id, name: user.name, phone: user.phone, email: user.email };
}

/* ============================ 认证与协议 ============================ */

router.post('/auth/login', wrap(async (req, res) => {
  const { account, password } = req.body || {};
  if (!account || !password) return fail(res, 400, 'BAD_REQUEST', '请输入账号与密码');
  const rows = await db().query(
    'SELECT * FROM users WHERE phone = ? OR lower(email) = lower(?) OR lower(name) = lower(?) LIMIT 1',
    [String(account), String(account), String(account)]);
  const u = rows[0];
  if (!u || !util.verifyPassword(password, u.password_hash)) return fail(res, 401, 'INVALID_CREDENTIALS', '账号或密码错误');
  if (u.disabled) return fail(res, 403, 'DISABLED', '账号已被停用');
  const token = util.token();
  await db().query('INSERT INTO auth_tokens (token, user_id, created_at) VALUES (?, ?, ?)', [token, u.id, util.nowIso()]);
  const user = await auth.loadUser(u.id);
  await auth.audit(user, 'auth.login', 'user', u.id, null, {});
  ok(res, { token, user });
}));

router.post('/auth/register', wrap(async (req, res) => {
  const { name, phone, email, password, placeId } = req.body || {};
  if (!name || !phone || !password) return fail(res, 400, 'BAD_REQUEST', '请填写姓名、手机号与密码');
  if (String(password).length < 6) return fail(res, 400, 'WEAK_PASSWORD', '密码至少 6 位');
  const exists = await db().query('SELECT id FROM users WHERE phone = ?', [String(phone)]);
  if (exists.length) return fail(res, 409, 'PHONE_EXISTS', '该手机号已注册');
  const id = util.uid('u');
  await db().query('INSERT INTO users (id, name, phone, email, password_hash, disabled, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    [id, String(name), String(phone), email ? String(email) : null, util.hashPassword(password), util.nowIso()]);
  await db().query('INSERT INTO user_roles (user_id, role, place_id) VALUES (?, ?, ?)', [id, 'citizen', placeId || null]);
  const token = util.token();
  await db().query('INSERT INTO auth_tokens (token, user_id, created_at) VALUES (?, ?, ?)', [token, id, util.nowIso()]);
  const user = await auth.loadUser(id);
  ok(res, { token, user });
}));

router.get('/legal/current', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM legal_versions ORDER BY published_at DESC LIMIT 1');
  const v = rows[0] || { version: '1.0', body: '', published_at: util.nowIso() };
  ok(res, { version: v.version, body: v.body, published_at: v.published_at });
}));

/* 设备数据上报：使用设备令牌，不走用户登录 */
router.post('/device-ingest', wrap(async (req, res) => {
  const header = req.headers['x-device-token'] || req.headers.authorization || '';
  const tok = String(header).replace(/^Device\s+/i, '').replace(/^Bearer\s+/i, '').trim();
  if (!tok) return fail(res, 401, 'UNAUTHORIZED', '缺少设备令牌');
  const rows = await db().query('SELECT * FROM devices WHERE ingest_token = ?', [tok]);
  if (!rows.length) return fail(res, 401, 'UNAUTHORIZED', '设备令牌无效');
  const d = rows[0];
  const b = req.body || {};
  const at = util.nowIso();
  await db().query('INSERT INTO device_telemetry (id, device_id, hr, spo2, battery, lat, lng, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [util.uid('tel'), d.id, b.hr != null ? util.num(b.hr) : null, b.spo2 != null ? util.num(b.spo2) : null,
      b.battery != null ? util.num(b.battery) : null, b.lat != null ? util.num(b.lat) : null, b.lng != null ? util.num(b.lng) : null, at]);
  await db().query('UPDATE devices SET last_seen_at = ?, battery = COALESCE(?, battery), status = ? WHERE id = ?',
    [at, b.battery != null ? util.num(b.battery) : null, b.alert ? 'alarm' : 'online', d.id]);
  if (b.alert) {
    await db().query('INSERT INTO device_events (id, device_id, type, level, message, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [util.uid('dev'), d.id, b.alert, 'critical', b.message || '设备触发紧急告警', at]);
    if (d.owner_user_id) await auth.notify(d.owner_user_id, '智能设备紧急告警', `${d.name}：${b.message || '检测到异常，请及时查看'}`, 'critical', 'device', 'device', d.id);
  }
  ok(res, { received: true, at });
}));

/* 后续接口均需登录 */
router.use(auth.authMiddleware());

router.post('/auth/logout', wrap(async (req, res) => {
  await db().query('DELETE FROM auth_tokens WHERE token = ?', [req.token]);
  ok(res, { loggedOut: true });
}));

router.get('/auth/me', wrap(async (req, res) => {
  const u = req.user;
  ok(res, {
    id: u.id, name: u.name, phone: u.phone, email: u.email,
    roles: u.roles, permissions: u.permissions, isAdmin: u.isAdmin, volunteer: u.volunteer
  });
}));

router.get('/consent', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM consents WHERE user_id = ?', [req.user.id]);
  const current = await db().query('SELECT version FROM legal_versions ORDER BY published_at DESC LIMIT 1');
  const version = current.length ? current[0].version : '1.0';
  const agreed = rows.some((r) => r.version === version);
  ok(res, { agreed, version, acceptedVersion: rows.length ? rows[rows.length - 1].version : null });
}));

router.post('/consent', wrap(async (req, res) => {
  const { version, scope } = req.body || {};
  const current = await db().query('SELECT version FROM legal_versions ORDER BY published_at DESC LIMIT 1');
  const cur = current.length ? current[0].version : '1.0';
  if (!version || version !== cur) return fail(res, 409, 'LEGAL_VERSION_MISMATCH', '协议已更新，请重新阅读');
  const exists = await db().query('SELECT user_id FROM consents WHERE user_id = ? AND version = ?', [req.user.id, version]);
  if (!exists.length) {
    await db().query('INSERT INTO consents (user_id, version, scope, agreed_at) VALUES (?, ?, ?, ?)',
      [req.user.id, version, scope || 'all', util.nowIso()]);
  }
  ok(res, { agreed: true, version });
}));

router.get('/places', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM places ORDER BY level DESC, name ASC');
  ok(res, { items: rows.map((p) => ({ id: p.id, name: p.name, type: p.type, level: p.level, parentId: p.parent_id })) });
}));

/* ============================ 首页与公告 ============================ */

router.get('/home/summary', wrap(async (req, res) => {
  const [aeds, vols, resp, training] = await Promise.all([
    db().query('SELECT COUNT(*) AS c FROM aeds'),
    db().query("SELECT COUNT(*) AS c FROM volunteers WHERE status = 'online' OR duty = 1"),
    db().query(`SELECT created_at, dispatched_at FROM incidents WHERE dispatched_at IS NOT NULL AND created_at >= ?`, [new Date(Date.now() - 30 * 864e5).toISOString()]),
    db().query("SELECT COUNT(*) AS c FROM training_sessions WHERE status = 'open'")
  ]);
  let avg = 0;
  if (resp.length) {
    const total = resp.reduce((s, r) => s + Math.max(0, (new Date(r.dispatched_at) - new Date(r.created_at)) / 60000), 0);
    avg = Math.round((total / resp.length) * 10) / 10;
  }
  ok(res, {
    aedTotal: util.num(aeds[0] && aeds[0].c),
    volunteerOnline: util.num(vols[0] && vols[0].c),
    avgResponseMinutes: avg,
    trainingOpen: util.num(training[0] && training[0].c)
  });
}));

router.get('/announcements', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 20');
  const now = Date.now();
  ok(res, {
    items: rows.filter((a) => !a.expires_at || new Date(a.expires_at).getTime() > now).map((a) => ({
      id: a.id, title: a.title, body: a.body, level: a.level, pinned: !!a.pinned, createdAt: a.created_at
    }))
  });
}));

/* ============================ 急救事件 ============================ */

const IDEMPOTENCY = new Map();

async function publicNoFor() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const prefix = 'JJ' + ymd;
  const rows = await db().query('SELECT public_no FROM incidents WHERE public_no LIKE ? ORDER BY public_no DESC LIMIT 1', [prefix + '%']);
  let next = 1;
  if (rows.length) {
    const tail = Number(String(rows[0].public_no).slice(prefix.length));
    if (Number.isFinite(tail)) next = tail + 1;
  }
  return prefix + String(next).padStart(4, '0');
}

async function nearestAvailableVehicle(placeId) {
  const rows = await db().query(
    "SELECT * FROM vehicles WHERE status IN ('patrol','idle','available') AND battery >= 20 ORDER BY battery DESC LIMIT 5");
  if (!rows.length) return null;
  return rows[0];
}

router.post('/incidents', wrap(async (req, res) => {
  const b = req.body || {};
  const key = req.headers['x-idempotency-key'];
  if (key && IDEMPOTENCY.has(key)) {
    const existing = await getIncident(IDEMPOTENCY.get(key));
    if (existing) return ok(res, { incident: { id: existing.id, publicNo: existing.public_no, status: existing.status } });
  }
  const lat = b.lat != null ? util.num(b.lat) : null;
  const lng = b.lng != null ? util.num(b.lng) : null;
  const place = (lat != null && lng != null ? await nearestPlace(lat, lng) : null) || await placeOfUser(req.user);
  const id = util.uid('inc');
  const publicNo = await publicNoFor();
  const at = util.nowIso();
  await db().query(
    `INSERT INTO incidents (id, public_no, status, place_id, place_name, reporter_id, contact_name, contact_phone,
      symptoms, lat, lng, accuracy, source, created_at) VALUES (?, ?, 'created', ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?)`,
    [id, publicNo, place ? place.id : null, place ? place.name : '当前位置', req.user.id,
      req.user.name, req.user.phone, lat, lng, b.accuracy != null ? util.num(b.accuracy) : null, b.source || 'app', at]);
  await addEvent(id, 'created', { by: req.user.name, source: b.source || 'app' });
  if (key) IDEMPOTENCY.set(key, id);

  const volunteers = await db().query(
    "SELECT v.user_id FROM volunteers v WHERE v.pending = 0 AND v.duty = 1" + (place ? ' AND v.place_id = ?' : '') + ' LIMIT 50',
    place ? [place.id] : []);
  for (const v of volunteers) {
    await auth.notify(v.user_id, '附近有人呼救', `${place ? place.name : '附近'}发生急救呼救，请尽快查看。`, 'critical', 'incident', 'incident', id);
  }
  if (volunteers.length) await addEvent(id, 'alerted', { count: volunteers.length });

  const vehicle = await nearestAvailableVehicle(place ? place.id : null);
  if (vehicle) {
    const eta = 4 + Math.floor(Math.random() * 5);
    await db().query(
      "UPDATE incidents SET status = 'dispatched', dispatched_at = ?, dispatch_vehicle_id = ?, dispatch_status = 'dispatched', eta_minutes = ? WHERE id = ?",
      [util.nowIso(), vehicle.id, eta, id]);
    await db().query("UPDATE vehicles SET status = 'dispatching', updated_at = ? WHERE id = ?", [util.nowIso(), vehicle.id]);
    await addEvent(id, 'dispatched', { vehicle: vehicle.name, eta, auto: true });
    await auth.notify(req.user.id, '急救车已派出', `${vehicle.name} 预计 ${eta} 分钟到达，请保持电话畅通。`, 'success', 'incident', 'incident', id);
  } else {
    setTimeout(async () => {
      try {
        const cur = await getIncident(id);
        if (!cur || cur.status !== 'created') return;
        await addEvent(id, 'escalated', { radius: 500, afterSeconds: 15 });
        await auth.notify(req.user.id, '正在扩大通知范围', '暂无可调度车辆，已向 500 米内救护员扩大通知。', 'warning', 'incident', 'incident', id);
      } catch (e) { /* ignore */ }
    }, 15000);
  }
  const inc = await getIncident(id);
  ok(res, { incident: { id, publicNo, status: inc ? inc.status : 'created' } });
}));

router.get('/incidents/nearby', wrap(async (req, res) => {
  const rows = await db().query(
    "SELECT * FROM incidents WHERE status IN ('created','alerting','dispatched','enroute','arrived') ORDER BY created_at DESC LIMIT 50");
  const me = req.user.volunteer;
  const volRows = await db().query('SELECT * FROM volunteers WHERE user_id = ?', [req.user.id]);
  const v = volRows[0];
  const from = v && v.lat != null ? { lat: v.lat, lng: v.lng } : null;
  const items = [];
  for (const inc of rows) {
    if (inc.reporter_id === req.user.id) continue;
    const d = from ? distanceMeters(from, { lat: inc.lat, lng: inc.lng }) : null;
    const myResp = await db().query('SELECT 1 AS x FROM incident_responses WHERE incident_id = ? AND user_id = ?', [inc.id, req.user.id]);
    const myDecl = await db().query('SELECT 1 AS x FROM incident_declines WHERE incident_id = ? AND user_id = ?', [inc.id, req.user.id]);
    const first = await db().query('SELECT u.name FROM incident_responses ir LEFT JOIN users u ON u.id = ir.user_id WHERE ir.incident_id = ? ORDER BY ir.at ASC LIMIT 1', [inc.id]);
    items.push({
      id: inc.id, publicNo: inc.public_no, status: inc.status,
      place: inc.place_name, distanceMeters: d, createdAt: inc.created_at,
      symptoms: util.parseJson(inc.symptoms, []),
      respondedByMe: myResp.length > 0, declinedByMe: myDecl.length > 0,
      primaryResponder: first.length ? first[0].name : null
    });
  }
  items.sort((a, b) => (a.distanceMeters == null ? 1e12 : a.distanceMeters) - (b.distanceMeters == null ? 1e12 : b.distanceMeters));
  ok(res, { items });
}));

router.get('/incidents', wrap(async (req, res) => {
  const mine = req.query.mine === '1' || req.query.mine === 'true';
  let rows;
  if (mine) {
    rows = await db().query('SELECT * FROM incidents WHERE reporter_id = ? ORDER BY created_at DESC LIMIT 50', [req.user.id]);
  } else {
    rows = await db().query('SELECT * FROM incidents ORDER BY created_at DESC LIMIT 100');
  }
  ok(res, { items: rows.map((r) => ({ ...baseIncident(r), reporterId: r.reporter_id })) });
}));

router.get('/incidents/:id', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  ok(res, await incidentDetail(inc));
}));

router.post('/incidents/:id/respond', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const at = util.nowIso();
  const exists = await db().query('SELECT user_id FROM incident_responses WHERE incident_id = ? AND user_id = ?', [inc.id, req.user.id]);
  if (!exists.length) {
    await db().query('INSERT INTO incident_responses (incident_id, user_id, kind, note, at) VALUES (?, ?, ?, ?, ?)',
      [inc.id, req.user.id, req.user.volunteer ? 'volunteer' : 'citizen', (req.body || {}).note || '', at]);
    await addEvent(inc.id, 'responded', { name: req.user.name });
    await auth.notify(inc.reporter_id, '救护员正在赶往', `${req.user.name} 已响应您的呼救。`, 'success', 'incident', 'incident', inc.id);
    if (!inc.responder_id) {
      await db().query('UPDATE incidents SET responder_id = ?, responder_at = ?, status = CASE WHEN status = \'created\' THEN \'enroute\' ELSE status END WHERE id = ?',
        [req.user.id, at, inc.id]);
    }
  }
  const updated = await getIncident(inc.id);
  ok(res, await incidentDetail(updated));
}));

router.post('/incidents/:id/decline', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const exists = await db().query('SELECT 1 AS x FROM incident_declines WHERE incident_id = ? AND user_id = ?', [inc.id, req.user.id]);
  if (!exists.length) {
    await db().query('INSERT INTO incident_declines (incident_id, user_id, reason, at) VALUES (?, ?, ?, ?)',
      [inc.id, req.user.id, (req.body || {}).reason || '', util.nowIso()]);
    await addEvent(inc.id, 'declined', { name: req.user.name, reason: (req.body || {}).reason || '' });
  }
  ok(res, { declined: true });
}));

router.post('/incidents/:id/arrive', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  await db().query("UPDATE incidents SET status = 'arrived', arrived_at = ? WHERE id = ?", [util.nowIso(), inc.id]);
  await addEvent(inc.id, 'arrived', { name: req.user.name });
  await auth.notify(inc.reporter_id, '救护员已到达', `${req.user.name} 已到达现场。`, 'success', 'incident', 'incident', inc.id);
  ok(res, await incidentDetail(await getIncident(inc.id)));
}));

router.post('/incidents/:id/close', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  await db().query("UPDATE incidents SET status = 'closed', closed_at = ? WHERE id = ?", [util.nowIso(), inc.id]);
  if (inc.dispatch_vehicle_id) await db().query("UPDATE vehicles SET status = 'patrol', updated_at = ? WHERE id = ?", [util.nowIso(), inc.dispatch_vehicle_id]);
  await addEvent(inc.id, 'closed', { by: req.user.name });
  ok(res, await incidentDetail(await getIncident(inc.id)));
}));

router.post('/incidents/:id/cancel', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const reason = (req.body || {}).reason || '呼救者取消';
  await db().query("UPDATE incidents SET status = 'cancelled', closed_at = ?, cancel_reason = ? WHERE id = ?", [util.nowIso(), reason, inc.id]);
  if (inc.dispatch_vehicle_id) await db().query("UPDATE vehicles SET status = 'patrol', updated_at = ? WHERE id = ?", [util.nowIso(), inc.dispatch_vehicle_id]);
  await addEvent(inc.id, 'cancelled', { reason, by: req.user.name });
  ok(res, await incidentDetail(await getIncident(inc.id)));
}));

router.get('/incidents/:id/call-targets', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const items = [];
  if (inc.reporter_id && inc.reporter_id !== req.user.id) {
    const u = await db().query('SELECT id, name, phone FROM users WHERE id = ?', [inc.reporter_id]);
    if (u.length) items.push({ userId: u[0].id, name: u[0].name, label: '呼救者', role: 'reporter', phone: u[0].phone || inc.contact_phone });
  }
  if (inc.contact_phone && (!inc.reporter_id || inc.reporter_id === req.user.id)) {
    items.push({ userId: null, name: inc.contact_name || '呼救联系人', label: '呼救联系人', role: 'contact', phone: inc.contact_phone });
  }
  const resps = await db().query('SELECT ir.user_id, u.name, u.phone FROM incident_responses ir LEFT JOIN users u ON u.id = ir.user_id WHERE ir.incident_id = ?', [inc.id]);
  for (const r of resps) {
    if (r.user_id === req.user.id) continue;
    items.push({ userId: r.user_id, name: r.name || '救护员', label: '现场救护员', role: 'responder', phone: r.phone || '' });
  }
  ok(res, { items });
}));

router.post('/incidents/:id/call', wrap(async (req, res) => {
  const inc = await getIncident(req.params.id);
  if (!inc) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const { toUserId, purpose } = req.body || {};
  let callee = null;
  if (toUserId) {
    const u = await db().query('SELECT id, name, phone FROM users WHERE id = ?', [toUserId]);
    if (u.length) callee = u[0];
  } else if (inc.reporter_id && inc.reporter_id !== req.user.id) {
    const u = await db().query('SELECT id, name, phone FROM users WHERE id = ?', [inc.reporter_id]);
    if (u.length) callee = u[0];
  }
  const phone = (callee && callee.phone) || inc.contact_phone;
  if (!phone) return fail(res, 400, 'NO_PHONE', '对方暂无可拨号码');
  await db().query('INSERT INTO incident_calls (id, incident_id, caller_id, callee_id, caller_name, callee_name, purpose, mode, virtual_number, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [util.uid('call'), inc.id, req.user.id, callee ? callee.id : null, req.user.name, callee ? callee.name : (inc.contact_name || '呼救联系人'),
      purpose || 'voice', 'direct', null, util.nowIso()]);
  await addEvent(inc.id, 'call', { from: req.user.name, to: callee ? callee.name : (inc.contact_name || '呼救联系人'), purpose: purpose || 'voice' });
  ok(res, { mode: 'direct', name: callee ? callee.name : (inc.contact_name || '呼救联系人'), phone, telUrl: 'tel:' + phone });
}));

/* ============================ 车辆 ============================ */

router.get('/vehicles', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM vehicles ORDER BY name ASC');
  ok(res, {
    items: rows.map((v) => ({
      id: v.id, name: v.name, model: v.model, status: v.status,
      place: v.place_name, zone: v.zone, battery: v.battery, range: v.range_km,
      location: v.lat != null ? { lat: v.lat, lng: v.lng } : null,
      supplies: util.parseJson(v.supplies, {}), updatedAt: v.updated_at, etaMinutes: null
    }))
  });
}));

router.post('/vehicles/:id/commands', wrap(async (req, res) => {
  const { command } = req.body || {};
  const rows = await db().query('SELECT * FROM vehicles WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '车辆不存在');
  await db().query('INSERT INTO vehicle_commands (id, vehicle_id, command, by_user, at) VALUES (?, ?, ?, ?, ?)',
    [util.uid('cmd'), req.params.id, String(command || ''), req.user.id, util.nowIso()]);
  const map = { dispatch: 'dispatching', patrol: 'patrol', return: 'returning', charge: 'charging' };
  if (map[command]) await db().query('UPDATE vehicles SET status = ?, updated_at = ? WHERE id = ?', [map[command], util.nowIso(), req.params.id]);
  bus.emit('vehicle.updated', { id: req.params.id });
  ok(res, { accepted: true, command });
}));

/* ============================ 志愿者 ============================ */

async function volunteerPayload(userId) {
  const rows = await db().query('SELECT * FROM volunteers WHERE user_id = ?', [userId]);
  if (!rows.length) return null;
  const v = rows[0];
  const assigns = await db().query(
    `SELECT ta.*, t.title, t.description, t.place_name, t.start_at, t.end_at, t.hours AS task_hours
     FROM task_assignments ta LEFT JOIN tasks t ON t.id = ta.task_id WHERE ta.volunteer_id = ? ORDER BY ta.accepted_at DESC LIMIT 30`, [v.id]);
  return {
    id: v.id, level: v.level, pending: !!v.pending, status: v.status, duty: !!v.duty,
    hours: v.hours, place: v.place_name, placeId: v.place_id,
    certs: util.parseJson(v.certs, []),
    tasks: assigns.map((a) => ({
      id: a.id, taskId: a.task_id, title: a.title || '服务任务', description: a.description || '',
      place: a.place_name || '', hours: a.task_hours != null ? a.task_hours : a.hours,
      start: a.start_at || a.accepted_at, end: a.end_at, status: a.status
    }))
  };
}

router.get('/volunteers/me', wrap(async (req, res) => {
  const v = await volunteerPayload(req.user.id);
  if (!v) return fail(res, 404, 'NOT_VOLUNTEER', '尚未加入救护员队伍');
  ok(res, v);
}));

router.post('/volunteers/apply', wrap(async (req, res) => {
  const { placeId } = req.body || {};
  const place = placeId ? await db().query('SELECT * FROM places WHERE id = ?', [placeId]) : [];
  const exists = await db().query('SELECT id FROM volunteers WHERE user_id = ?', [req.user.id]);
  if (!exists.length) {
    await db().query('INSERT INTO volunteers (id, user_id, place_id, place_name, level, status, duty, pending, hours, certs, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, 1, 0, ?, ?)',
      [util.uid('vol'), req.user.id, placeId || null, place.length ? place[0].name : null, '初级救护员', 'offline', '[]', util.nowIso()]);
  }
  ok(res, { pending: true });
}));

router.post('/volunteers/me/duty', wrap(async (req, res) => {
  const { duty, lat, lng } = req.body || {};
  const rows = await db().query('SELECT * FROM volunteers WHERE user_id = ?', [req.user.id]);
  if (!rows.length) return fail(res, 404, 'NOT_VOLUNTEER', '尚未加入救护员队伍');
  await db().query('UPDATE volunteers SET duty = ?, status = ?, lat = COALESCE(?, lat), lng = COALESCE(?, lng) WHERE user_id = ?',
    [duty ? 1 : 0, duty ? 'online' : 'offline', lat != null ? util.num(lat) : null, lng != null ? util.num(lng) : null, req.user.id]);
  ok(res, await volunteerPayload(req.user.id));
}));

router.post('/volunteers/me/location', wrap(async (req, res) => {
  const { lat, lng } = req.body || {};
  await db().query('UPDATE volunteers SET lat = ?, lng = ? WHERE user_id = ?',
    [lat != null ? util.num(lat) : null, lng != null ? util.num(lng) : null, req.user.id]);
  ok(res, { updated: true });
}));

router.get('/volunteers', wrap(async (req, res) => {
  const rows = await db().query('SELECT v.*, u.name, u.phone, u.email FROM volunteers v LEFT JOIN users u ON u.id = v.user_id ORDER BY v.created_at DESC');
  ok(res, {
    items: rows.map((v) => ({
      id: v.id, name: v.name, phone: v.phone, email: v.email, place: v.place_name,
      level: v.level, certs: util.parseJson(v.certs, []), hours: v.hours,
      pending: !!v.pending, status: v.status, duty: !!v.duty
    }))
  });
}));

router.post('/volunteers/:id/verify', wrap(async (req, res) => {
  const { decision, certs } = req.body || {};
  const rows = await db().query('SELECT * FROM volunteers WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '志愿者不存在');
  const approved = decision === 'approve' || decision === 'approved';
  await db().query('UPDATE volunteers SET pending = 0, status = ?, certs = COALESCE(?, certs) WHERE id = ?',
    [approved ? 'offline' : 'rejected', certs ? JSON.stringify(certs) : null, req.params.id]);
  if (approved) {
    await db().query("INSERT INTO user_roles (user_id, role, place_id) VALUES (?, 'volunteer', ?)", [rows[0].user_id, rows[0].place_id]);
    await auth.notify(rows[0].user_id, '救护员认证已通过', '您已通过资质审核，可接收附近呼救任务。', 'success', 'volunteer');
  } else {
    await auth.notify(rows[0].user_id, '救护员认证未通过', '请补充或更新资质材料后重新提交。', 'warning', 'volunteer');
  }
  ok(res, { verified: approved });
}));

/* ============================ 救护员申请 ============================ */

router.get('/rescuer/application', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM rescuer_applications WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.user.id]);
  if (!rows.length) return ok(res, { application: null });
  const a = rows[0];
  ok(res, {
    application: {
      id: a.id, status: a.status, realName: a.real_name, phone: a.phone,
      placeId: a.place_id, place: a.place_name, certType: a.cert_type,
      certNo: a.cert_no, certIssuer: a.cert_issuer, reviewNote: a.review_note,
      createdAt: a.created_at, reviewedAt: a.reviewed_at
    }
  });
}));

router.post('/rescuer/application', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.realName || !b.phone || !b.certNo || !b.placeId) return fail(res, 400, 'BAD_REQUEST', '请完整填写申请资料');
  const pending = await db().query("SELECT id FROM rescuer_applications WHERE user_id = ? AND status = 'pending'", [req.user.id]);
  if (pending.length) return fail(res, 409, 'PENDING_EXISTS', '已有待审核的申请');
  const place = await db().query('SELECT * FROM places WHERE id = ?', [b.placeId]);
  const id = util.uid('app');
  await db().query(
    `INSERT INTO rescuer_applications (id, user_id, real_name, phone, place_id, place_name, cert_type, cert_no, cert_issuer, cert_image, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [id, req.user.id, b.realName, b.phone, b.placeId, place.length ? place[0].name : '', b.certType || '', b.certNo, b.certIssuer || '', b.certImage || null, util.nowIso()]);
  await auth.audit(req.user, 'rescuer.apply', 'rescuer_application', id, b.placeId, {});
  ok(res, { application: { id, status: 'pending' } });
}));

/* ============================ 服务任务 ============================ */

router.get('/tasks', wrap(async (req, res) => {
  const rows = await db().query("SELECT * FROM tasks WHERE status IN ('open','ongoing') ORDER BY start_at ASC LIMIT 50");
  ok(res, {
    items: rows.map((t) => ({
      id: t.id, title: t.title, description: t.description, place: t.place_name,
      start: t.start_at, end: t.end_at, needCount: t.need_count, hours: t.hours, status: t.status
    }))
  });
}));

async function ensureVolunteer(user) {
  const rows = await db().query('SELECT * FROM volunteers WHERE user_id = ?', [user.id]);
  return rows.length ? rows[0] : null;
}

router.post('/tasks/:id/accept', wrap(async (req, res) => {
  const v = await ensureVolunteer(req.user);
  if (!v) return fail(res, 403, 'NOT_VOLUNTEER', '请先加入救护员队伍');
  const t = await db().query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
  if (!t.length) return fail(res, 404, 'NOT_FOUND', '任务不存在');
  const exists = await db().query('SELECT id FROM task_assignments WHERE task_id = ? AND volunteer_id = ?', [req.params.id, v.id]);
  if (!exists.length) {
    await db().query('INSERT INTO task_assignments (id, task_id, volunteer_id, user_id, status, accepted_at) VALUES (?, ?, ?, ?, ?, ?)',
      [util.uid('ta'), req.params.id, v.id, req.user.id, 'accepted', util.nowIso()]);
  }
  ok(res, { accepted: true });
}));

router.post('/tasks/:id/checkin', wrap(async (req, res) => {
  const a = await db().query('SELECT * FROM task_assignments WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!a.length) return fail(res, 404, 'NOT_FOUND', '任务不存在');
  await db().query("UPDATE task_assignments SET status = 'checked_in', checkin_at = ? WHERE id = ?", [util.nowIso(), req.params.id]);
  ok(res, { checkedIn: true });
}));

router.post('/tasks/:id/complete', wrap(async (req, res) => {
  const a = await db().query('SELECT * FROM task_assignments WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!a.length) return fail(res, 404, 'NOT_FOUND', '任务不存在');
  const hours = (req.body || {}).hours != null ? util.num((req.body || {}).hours) : 1;
  await db().query("UPDATE task_assignments SET status = 'completed', completed_at = ?, hours = ? WHERE id = ?", [util.nowIso(), hours, req.params.id]);
  await db().query('UPDATE volunteers SET hours = hours + ? WHERE id = ?', [hours, a[0].volunteer_id]);
  const v = await db().query('SELECT hours FROM volunteers WHERE id = ?', [a[0].volunteer_id]);
  ok(res, { hours, totalHours: v.length ? v[0].hours : hours });
}));

/* ============================ AED ============================ */

router.get('/aeds', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM aeds ORDER BY name ASC');
  ok(res, {
    items: rows.map((a) => ({
      id: a.id, name: a.name, place: a.place_name, address: a.address, hours: a.hours,
      status: a.status, battery: a.battery, electrodeExpiry: a.electrode_expiry,
      manager: a.manager, location: a.lat != null ? { lat: a.lat, lng: a.lng } : null,
      lastInspectionAt: a.last_inspection_at
    }))
  });
}));

router.get('/aeds/:id', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM aeds WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'AED 不存在');
  const a = rows[0];
  const insp = await db().query('SELECT * FROM aed_inspections WHERE aed_id = ? ORDER BY at DESC LIMIT 30', [req.params.id]);
  ok(res, {
    id: a.id, name: a.name, place: a.place_name, address: a.address, hours: a.hours,
    status: a.status, battery: a.battery, electrodeExpiry: a.electrode_expiry,
    manager: a.manager, location: a.lat != null ? { lat: a.lat, lng: a.lng } : null,
    lastInspectionAt: a.last_inspection_at,
    inspections: insp.map((i) => ({ id: i.id, result: i.result, items: util.parseJson(i.items, []), volunteer: i.volunteer_name, at: i.at }))
  });
}));

router.post('/aeds/:id/inspections', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM aeds WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'AED 不存在');
  const { result, items } = req.body || {};
  const at = util.nowIso();
  await db().query('INSERT INTO aed_inspections (id, aed_id, result, items, volunteer_name, user_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [util.uid('ins'), req.params.id, result || 'normal', JSON.stringify(items || []), req.user.name, req.user.id, at]);
  await db().query('UPDATE aeds SET last_inspection_at = ?, status = ? WHERE id = ?', [at, result === 'fault' ? 'fault' : 'normal', req.params.id]);
  bus.emit('aed.updated', { id: req.params.id });
  ok(res, { inspected: true, at });
}));

/* ============================ 学习 / 健康 / 联系人 ============================ */

router.get('/courses', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM courses ORDER BY sort ASC');
  const prog = await db().query('SELECT * FROM course_progress WHERE user_id = ?', [req.user.id]);
  const pmap = new Map(prog.map((p) => [p.course_id, p.progress]));
  ok(res, {
    items: rows.map((c) => ({
      id: c.id, title: c.title, category: c.category, minutes: c.minutes,
      steps: util.parseJson(c.steps, []), progress: pmap.get(c.id) || 0
    }))
  });
}));

router.put('/courses/:id/progress', wrap(async (req, res) => {
  const progress = Math.max(0, Math.min(100, util.num((req.body || {}).progress)));
  const exists = await db().query('SELECT user_id FROM course_progress WHERE user_id = ? AND course_id = ?', [req.user.id, req.params.id]);
  if (exists.length) {
    await db().query('UPDATE course_progress SET progress = ?, updated_at = ? WHERE user_id = ? AND course_id = ?', [progress, util.nowIso(), req.user.id, req.params.id]);
  } else {
    await db().query('INSERT INTO course_progress (user_id, course_id, progress, updated_at) VALUES (?, ?, ?, ?)', [req.user.id, req.params.id, progress, util.nowIso()]);
  }
  ok(res, { progress });
}));

router.get('/health', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM health_records WHERE user_id = ?', [req.user.id]);
  if (!rows.length) return ok(res, { name: req.user.name || '', age: '', blood: '', allergy: '', history: '', meds: '', version: 0, updatedAt: null });
  const h = rows[0];
  ok(res, { name: h.name, age: h.age, blood: h.blood, allergy: h.allergy, history: h.history, meds: h.meds, version: h.version, updatedAt: h.updated_at });
}));

router.put('/health', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM health_records WHERE user_id = ?', [req.user.id]);
  const ifMatch = req.headers['if-match'] != null ? Number(req.headers['if-match']) : null;
  if (rows.length && ifMatch != null && Number(rows[0].version) !== ifMatch) {
    return fail(res, 409, 'CONFLICT_VERSION', '健康档案已被更新，请刷新后重试');
  }
  const version = rows.length ? Number(rows[0].version) + 1 : 1;
  if (rows.length) {
    await db().query('UPDATE health_records SET name = ?, age = ?, blood = ?, allergy = ?, history = ?, meds = ?, version = ?, updated_at = ? WHERE user_id = ?',
      [b.name || '', b.age || '', b.blood || '', b.allergy || '', b.history || '', b.meds || '', version, util.nowIso(), req.user.id]);
  } else {
    await db().query('INSERT INTO health_records (user_id, name, age, blood, allergy, history, meds, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, b.name || '', b.age || '', b.blood || '', b.allergy || '', b.history || '', b.meds || '', version, util.nowIso()]);
  }
  ok(res, { version, updatedAt: util.nowIso() });
}));

router.get('/contacts', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at ASC', [req.user.id]);
  ok(res, { items: rows.map((c) => ({ id: c.id, name: c.name, phone: c.phone, relation: c.relation })) });
}));

router.post('/contacts', wrap(async (req, res) => {
  const { name, phone, relation } = req.body || {};
  if (!name || !phone) return fail(res, 400, 'BAD_REQUEST', '请填写姓名与电话');
  const id = util.uid('ct');
  await db().query('INSERT INTO contacts (id, user_id, name, phone, relation, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, req.user.id, name, phone, relation || '', util.nowIso()]);
  ok(res, { id, name, phone, relation: relation || '' });
}));

router.put('/contacts/:id', wrap(async (req, res) => {
  const { name, phone, relation } = req.body || {};
  await db().query('UPDATE contacts SET name = COALESCE(?, name), phone = COALESCE(?, phone), relation = COALESCE(?, relation) WHERE id = ? AND user_id = ?',
    [name || null, phone || null, relation != null ? relation : null, req.params.id, req.user.id]);
  ok(res, { updated: true });
}));

router.delete('/contacts/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM contacts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  ok(res, { deleted: true });
}));

/* ============================ 离线同步 ============================ */

router.post('/sync/batch', wrap(async (req, res) => {
  const ops = (req.body || {}).operations || [];
  const results = [];
  for (const op of ops.slice(0, 100)) {
    try {
      const p = op.payload || {};
      if (op.type === 'contact.create') {
        await db().query('INSERT INTO contacts (id, user_id, name, phone, relation, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [util.uid('ct'), req.user.id, p.name || '', p.phone || '', p.relation || '', util.nowIso()]);
      } else if (op.type === 'contact.update' && p.id) {
        await db().query('UPDATE contacts SET name = COALESCE(?, name), phone = COALESCE(?, phone), relation = COALESCE(?, relation) WHERE id = ? AND user_id = ?',
          [p.name || null, p.phone || null, p.relation != null ? p.relation : null, p.id, req.user.id]);
      } else if (op.type === 'contact.delete' && p.id) {
        await db().query('DELETE FROM contacts WHERE id = ? AND user_id = ?', [p.id, req.user.id]);
      } else if (op.type === 'health.update') {
        const cur = await db().query('SELECT user_id, version FROM health_records WHERE user_id = ?', [req.user.id]);
        if (cur.length) {
          await db().query('UPDATE health_records SET name = ?, age = ?, blood = ?, allergy = ?, history = ?, meds = ?, version = ?, updated_at = ? WHERE user_id = ?',
            [p.name || '', p.age || '', p.blood || '', p.allergy || '', p.history || '', p.meds || '', Number(cur[0].version) + 1, util.nowIso(), req.user.id]);
        } else {
          await db().query('INSERT INTO health_records (user_id, name, age, blood, allergy, history, meds, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)',
            [req.user.id, p.name || '', p.age || '', p.blood || '', p.allergy || '', p.history || '', p.meds || '', util.nowIso()]);
        }
      } else if (op.type === 'aed.inspect' && p.aedId) {
        await db().query('INSERT INTO aed_inspections (id, aed_id, result, items, volunteer_name, user_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [util.uid('ins'), p.aedId, p.result || 'normal', JSON.stringify(p.items || []), req.user.name, req.user.id, util.nowIso()]);
      } else {
        results.push({ id: op.id, status: 'failed', reason: 'unsupported' });
        continue;
      }
      results.push({ id: op.id, status: 'applied' });
    } catch (e) {
      results.push({ id: op.id, status: 'failed', reason: e.message });
    }
  }
  ok(res, { results });
}));

router.post('/device/alerts', wrap(async (req, res) => {
  const { type, hr } = req.body || {};
  const at = util.nowIso();
  const devices = await db().query('SELECT * FROM devices WHERE owner_user_id = ? ORDER BY last_seen_at DESC LIMIT 1', [req.user.id]);
  if (devices.length) {
    await db().query('INSERT INTO device_events (id, device_id, type, level, message, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [util.uid('dev'), devices[0].id, type || 'manual', 'critical', `手动上报：${type || '异常'}${hr ? '，心率 ' + hr : ''}`, at]);
    await db().query("UPDATE devices SET status = 'alarm' WHERE id = ?", [devices[0].id]);
  }
  await auth.notify(req.user.id, '已记录设备告警', `类型：${type || '异常'}${hr ? '，心率 ' + hr + ' bpm' : ''}`, 'critical', 'device');
  ok(res, { recorded: true });
}));

/* ============================ 通知 ============================ */

router.get('/notifications', wrap(async (req, res) => {
  const unreadOnly = req.query.unread === '1' || req.query.unread === 'true';
  const rows = await db().query(
    'SELECT * FROM notifications WHERE user_id = ?' + (unreadOnly ? ' AND read = 0' : '') + ' ORDER BY created_at DESC LIMIT 100',
    [req.user.id]);
  const unread = await db().query('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0', [req.user.id]);
  ok(res, {
    items: rows.map((n) => ({
      id: n.id, title: n.title, body: n.body, level: n.level, type: n.type,
      entityType: n.entity_type, entityId: n.entity_id, read: !!n.read, createdAt: n.created_at
    })),
    unread: util.num(unread[0] && unread[0].c)
  });
}));

router.post('/notifications/:id/read', wrap(async (req, res) => {
  await db().query('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  ok(res, { read: true });
}));

router.post('/notifications/read-all', wrap(async (req, res) => {
  await db().query('UPDATE notifications SET read = 1 WHERE user_id = ?', [req.user.id]);
  ok(res, { read: true });
}));

router.post('/push-tokens', wrap(async (req, res) => {
  const { token, platform } = req.body || {};
  if (!token) return fail(res, 400, 'BAD_REQUEST', '缺少推送令牌');
  const exists = await db().query('SELECT id FROM push_tokens WHERE user_id = ? AND token = ?', [req.user.id, token]);
  if (!exists.length) {
    await db().query('INSERT INTO push_tokens (id, user_id, token, platform, created_at) VALUES (?, ?, ?, ?, ?)',
      [util.uid('pt'), req.user.id, token, platform || 'web', util.nowIso()]);
  }
  ok(res, { registered: true });
}));

/* ============================ 培训 ============================ */

router.get('/training/sessions', wrap(async (req, res) => {
  const rows = await db().query("SELECT * FROM training_sessions WHERE status IN ('open','ongoing') ORDER BY starts_at ASC LIMIT 50");
  const items = [];
  for (const s of rows) {
    const enr = await db().query('SELECT COUNT(*) AS c FROM training_enrollments WHERE session_id = ?', [s.id]);
    const mine = await db().query('SELECT status FROM training_enrollments WHERE session_id = ? AND user_id = ?', [s.id, req.user.id]);
    const enrolled = util.num(enr[0] && enr[0].c);
    items.push({
      id: s.id, title: s.title, category: s.category, place: s.place_name,
      description: s.description, startsAt: s.starts_at, endsAt: s.ends_at,
      signupDeadline: s.signup_deadline, quota: s.quota, enrolled,
      remaining: Math.max(0, s.quota - enrolled), status: s.status,
      teacher: s.teacher, location: s.location,
      mine: mine.length ? { status: mine[0].status } : null
    });
  }
  ok(res, { items });
}));

router.get('/training/my', wrap(async (req, res) => {
  const rows = await db().query(
    `SELECT e.*, s.title, s.starts_at, s.location, s.place_name, s.category
     FROM training_enrollments e LEFT JOIN training_sessions s ON s.id = e.session_id
     WHERE e.user_id = ? ORDER BY e.enrolled_at DESC`, [req.user.id]);
  ok(res, {
    items: rows.map((e) => ({
      id: e.session_id, enrollmentId: e.id, title: e.title, status: e.status,
      startsAt: e.starts_at, location: e.location, place: e.place_name, category: e.category
    }))
  });
}));

router.post('/training/sessions/:id/enroll', wrap(async (req, res) => {
  const s = await db().query('SELECT * FROM training_sessions WHERE id = ?', [req.params.id]);
  if (!s.length) return fail(res, 404, 'NOT_FOUND', '培训不存在');
  const exists = await db().query('SELECT id FROM training_enrollments WHERE session_id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (exists.length) return ok(res, { enrolled: true, existing: true });
  const enr = await db().query('SELECT COUNT(*) AS c FROM training_enrollments WHERE session_id = ?', [req.params.id]);
  if (util.num(enr[0] && enr[0].c) >= s[0].quota) return fail(res, 409, 'FULL', '名额已满');
  await db().query('INSERT INTO training_enrollments (id, session_id, user_id, status, enrolled_at) VALUES (?, ?, ?, ?, ?)',
    [util.uid('enr'), req.params.id, req.user.id, 'enrolled', util.nowIso()]);
  ok(res, { enrolled: true });
}));

router.post('/training/sessions/:id/cancel', wrap(async (req, res) => {
  await db().query('DELETE FROM training_enrollments WHERE session_id = ? AND user_id = ?', [req.params.id, req.user.id]);
  ok(res, { cancelled: true });
}));

/* ============================ 考核 ============================ */

router.get('/quiz/questions', wrap(async (req, res) => {
  const limit = Math.max(1, Math.min(50, util.num(req.query.limit, 10)));
  const rows = await db().query('SELECT * FROM quiz_questions ORDER BY id ASC LIMIT ?', [limit]);
  ok(res, { items: rows.map((q) => ({ id: q.id, category: q.category, question: q.question, options: util.parseJson(q.options, []) })) });
}));

router.post('/quiz/attempts', wrap(async (req, res) => {
  const answers = (req.body || {}).answers || [];
  const detail = [];
  let score = 0;
  for (const a of answers) {
    const rows = await db().query('SELECT * FROM quiz_questions WHERE id = ?', [a.questionId]);
    if (!rows.length) continue;
    const q = rows[0];
    const correct = util.num(a.index) === util.num(q.answer_index);
    if (correct) score += 1;
    detail.push({
      questionId: q.id, question: q.question, options: util.parseJson(q.options, []),
      answer: util.num(q.answer_index), chosen: util.num(a.index), correct,
      explanation: q.explanation
    });
  }
  const total = detail.length;
  const passed = total > 0 && score / total >= 0.8;
  await db().query('INSERT INTO quiz_attempts (id, user_id, score, total, passed, detail, answers, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [util.uid('att'), req.user.id, score, total, passed ? 1 : 0, JSON.stringify(detail), JSON.stringify(answers), util.nowIso()]);
  ok(res, { score, total, passed, detail });
}));

router.get('/quiz/attempts/mine', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [req.user.id]);
  ok(res, {
    items: rows.map((a) => ({ id: a.id, score: a.score, total: a.total, passed: !!a.passed, createdAt: a.created_at }))
  });
}));

/* ============================ 助手 ============================ */

router.get('/assistant/status', wrap(async (req, res) => {
  ok(res, await ai.status());
}));

router.get('/assistant/scenarios', wrap(async (req, res) => {
  const st = await ai.status();
  ok(res, { items: ai.listScenarios(), ai: { enabled: st.enabled, model: st.model } });
}));

router.post('/assistant/ask', wrap(async (req, res) => {
  const { question, history } = req.body || {};
  if (!question || !String(question).trim()) return fail(res, 400, 'BAD_REQUEST', '请输入问题');
  ok(res, await ai.ask(String(question).slice(0, 1500), Array.isArray(history) ? history : []));
}));

router.get('/assistant/simulations', wrap(async (req, res) => {
  ok(res, { items: ai.listSimulations() });
}));

router.get('/assistant/simulations/:id', wrap(async (req, res) => {
  const sim = ai.SIMULATIONS.find((s) => s.id === req.params.id);
  if (!sim) return fail(res, 404, 'NOT_FOUND', '情景不存在');
  ok(res, { id: sim.id, title: sim.title, icon: sim.icon, difficulty: sim.difficulty, minutes: sim.minutes, summary: sim.summary });
}));

router.post('/assistant/simulations/:id/start', wrap(async (req, res) => {
  const r = ai.startSimulation(req.params.id);
  if (!r) return fail(res, 404, 'NOT_FOUND', '情景不存在');
  ok(res, r);
}));

router.post('/assistant/simulations/:id/turn', wrap(async (req, res) => {
  const { runId, action } = req.body || {};
  const r = ai.simulationTurn(req.params.id, runId, action);
  if (!r) return fail(res, 404, 'RUN_NOT_FOUND', '演练已结束或不存在');
  ok(res, r);
}));

/* ============================ 智能设备 ============================ */

function deviceSummary(d, linked) {
  return {
    id: d.id, name: d.name, type: d.type,
    typeLabel: DEVICE_TYPE_LABEL[d.type] || d.type,
    status: d.status, statusLabel: DEVICE_STATUS_LABEL[d.status] || d.status,
    place: d.place_name, battery: d.battery, model: d.model, serialNo: d.serial_no,
    lastSeenAt: d.last_seen_at,
    linked: linked || null
  };
}

async function deviceLinked(d) {
  if (!d.ref_id) return null;
  if (d.type === 'aed') {
    const rows = await db().query('SELECT * FROM aeds WHERE id = ?', [d.ref_id]);
    if (!rows.length) return null;
    return { kind: 'aed', id: rows[0].id, name: rows[0].name, status: rows[0].status, battery: rows[0].battery };
  }
  if (d.type === 'vehicle') {
    const rows = await db().query('SELECT * FROM vehicles WHERE id = ?', [d.ref_id]);
    if (!rows.length) return null;
    return { kind: 'vehicle', id: rows[0].id, name: rows[0].name, status: rows[0].status, battery: rows[0].battery };
  }
  return null;
}

router.get('/devices', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM devices ORDER BY created_at DESC');
  const mine = [];
  const shared = [];
  for (const d of rows) {
    const linked = await deviceLinked(d);
    const item = deviceSummary(d, linked);
    if (d.owner_user_id === req.user.id) mine.push(item);
    else if (d.owner_user_id == null) shared.push(item);
  }
  ok(res, { mine, shared });
}));

router.post('/devices/bind', wrap(async (req, res) => {
  const code = String((req.body || {}).code || '').trim();
  if (!code) return fail(res, 400, 'BAD_REQUEST', '请输入绑定码');
  const rows = await db().query('SELECT * FROM devices WHERE bind_code = ?', [code]);
  if (!rows.length) return fail(res, 404, 'INVALID_CODE', '绑定码无效或已过期');
  if (rows[0].owner_user_id && rows[0].owner_user_id !== req.user.id) return fail(res, 409, 'ALREADY_BOUND', '该设备已被绑定');
  await db().query('UPDATE devices SET owner_user_id = ?, bind_code = NULL WHERE id = ?', [req.user.id, rows[0].id]);
  const d = rows[0];
  ok(res, { device: deviceSummary(d, await deviceLinked(d)) });
}));

router.get('/devices/:id', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM devices WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '设备不存在');
  const d = rows[0];
  const tele = await db().query('SELECT * FROM device_telemetry WHERE device_id = ? ORDER BY at DESC LIMIT 30', [d.id]);
  const events = await db().query('SELECT * FROM device_events WHERE device_id = ? ORDER BY created_at DESC LIMIT 30', [d.id]);
  const owner = d.owner_user_id ? await db().query('SELECT name FROM users WHERE id = ?', [d.owner_user_id]) : [];
  ok(res, {
    device: {
      ...deviceSummary(d, await deviceLinked(d)),
      bindCode: d.bind_code, ingestToken: d.owner_user_id === req.user.id ? d.ingest_token : undefined,
      ownerName: owner.length ? owner[0].name : null,
      meta: util.parseJson(d.meta, {})
    },
    telemetry: tele.map((t) => ({ id: t.id, hr: t.hr, spo2: t.spo2, battery: t.battery, lat: t.lat, lng: t.lng, at: t.at })),
    events: events.map((e) => ({ id: e.id, type: e.type, level: e.level, message: e.message, createdAt: e.created_at })),
    linked: await deviceLinked(d),
    mine: d.owner_user_id === req.user.id
  });
}));

router.post('/devices/:id/unbind', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM devices WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '设备不存在');
  if (rows[0].owner_user_id !== req.user.id) return fail(res, 403, 'FORBIDDEN', '只能解绑自己的设备');
  await db().query('UPDATE devices SET owner_user_id = NULL, bind_code = ? WHERE id = ?',
    [String(Math.floor(100000 + Math.random() * 900000)), req.params.id]);
  ok(res, { unbound: true });
}));

router.post('/devices/:id/test-alert', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM devices WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '设备不存在');
  if (rows[0].owner_user_id !== req.user.id) return fail(res, 403, 'FORBIDDEN', '只能测试自己的设备');
  const at = util.nowIso();
  await db().query('INSERT INTO device_events (id, device_id, type, level, message, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [util.uid('dev'), req.params.id, 'test', 'warning', '设备测试告警', at]);
  await auth.notify(req.user.id, '设备测试告警', `${rows[0].name} 测试告警已触发。`, 'warning', 'device', 'device', req.params.id);
  ok(res, { tested: true, at });
}));

module.exports = router;
