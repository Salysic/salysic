'use strict';
const express = require('express');
const crypto = require('crypto');
const dbmod = require('./db');
const util = require('./util');
const auth = require('./auth');
const ai = require('./ai');
const bus = require('./bus');

const router = express.Router();
const db = () => dbmod.driverInit();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ok = (res, data, status) => res.status(status || 200).json({ ok: true, data });
const fail = (res, status, code, message) => res.status(status).json({ ok: false, code, message });
const ACTIVE = ['created', 'dispatched', 'enroute', 'arrived'];

router.use(auth.authMiddleware(), auth.requireAdmin);

async function placeClause(user, column) {
  const places = await auth.scopePlaces(user);
  if (places === null) return { sql: '', params: [] };
  if (!places.length) return { sql: ' AND 1 = 0', params: [] };
  return { sql: ` AND ${column} IN (${places.map(() => '?').join(',')})`, params: places };
}

async function placeMap() {
  const rows = await db().query('SELECT id, name FROM places');
  const m = new Map();
  rows.forEach((r) => m.set(r.id, r.name));
  return m;
}

function todayStart(offsetDays) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (offsetDays || 0));
  return d;
}

/* ============================ 总览 ============================ */

router.get('/overview', wrap(async (req, res) => {
  const pc = await placeClause(req.user, 'place_id');
  const scoped = pc.sql ? pc.sql.replace(/^\s*AND\s*/i, 'WHERE ') : '';
  const scopeParams = pc.params;
  const now = new Date();
  const today = todayStart(0).toISOString();
  const yesterday = todayStart(1).toISOString();

  const incidents = await db().query('SELECT * FROM incidents ' + scoped + ' ORDER BY created_at DESC LIMIT 500', scopeParams);
  const active = incidents.filter((i) => ACTIVE.includes(i.status)).length;
  const todayCount = incidents.filter((i) => i.created_at >= today).length;
  const yesterdayCount = incidents.filter((i) => i.created_at >= yesterday && i.created_at < today).length;
  const responded = incidents.filter((i) => i.dispatched_at);
  const avg = responded.length ? Math.round((responded.reduce((s, i) => s + Math.max(0, (new Date(i.dispatched_at) - new Date(i.created_at)) / 60000), 0) / responded.length) * 10) / 10 : 0;
  const trend = [];
  for (let k = 6; k >= 0; k--) {
    const start = todayStart(k);
    const end = todayStart(k - 1);
    const dstr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    trend.push({ date: dstr, count: incidents.filter((i) => i.created_at >= start.toISOString() && i.created_at < end.toISOString()).length });
  }

  const vols = await db().query('SELECT * FROM volunteers ' + scoped, scopeParams);
  const vehPc = await placeClause(req.user, 'place_id');
  const vehicles = await db().query('SELECT * FROM vehicles ' + (vehPc.sql ? vehPc.sql.replace(/^\s*AND\s*/i, 'WHERE ') : ''), vehPc.params);
  const aeds = await db().query('SELECT * FROM aeds ' + (vehPc.sql ? vehPc.sql.replace(/^\s*AND\s*/i, 'WHERE ') : ''), vehPc.params);

  const staleBefore = new Date(Date.now() - 30 * 864e5).toISOString();
  const expiringBefore = new Date(Date.now() + 60 * 864e5);
  const aedStats = {
    total: aeds.length,
    normal: aeds.filter((a) => a.status === 'normal').length,
    pending: aeds.filter((a) => a.status === 'pending').length,
    fault: aeds.filter((a) => a.status === 'fault').length,
    stale: aeds.filter((a) => !a.last_inspection_at || a.last_inspection_at < staleBefore).length,
    expiring: aeds.filter((a) => a.electrode_expiry && new Date(a.electrode_expiry + '-01').getTime() < expiringBefore.getTime()).length
  };
  const volStats = {
    total: vols.length,
    online: vols.filter((v) => v.status === 'online').length,
    onDuty: vols.filter((v) => v.duty).length,
    pending: vols.filter((v) => v.pending).length
  };
  const vehStats = {
    total: vehicles.length,
    patrol: vehicles.filter((v) => ['patrol', 'idle'].includes(v.status)).length,
    dispatching: vehicles.filter((v) => v.status === 'dispatching').length,
    onScene: vehicles.filter((v) => v.status === 'on_scene').length,
    charging: vehicles.filter((v) => v.status === 'charging').length,
    lowBattery: vehicles.filter((v) => v.battery < 40).length
  };

  const alarms = [];
  if (aedStats.fault) alarms.push({ level: 'critical', title: `${aedStats.fault} 台 AED 故障待处理` });
  if (aedStats.expiring) alarms.push({ level: 'warning', title: `${aedStats.expiring} 台 AED 电极片即将到期` });
  if (aedStats.stale) alarms.push({ level: 'info', title: `${aedStats.stale} 台 AED 超过 30 天未巡检` });
  if (volStats.pending) alarms.push({ level: 'warning', title: `${volStats.pending} 名志愿者待资质审核` });
  if (vehStats.lowBattery) alarms.push({ level: 'warning', title: `${vehStats.lowBattery} 台车辆电量低于 40%` });

  const vmap = new Map(vehicles.map((v) => [v.id, v]));
  const recent = incidents.slice(0, 8).map((i) => {
    const v = i.dispatch_vehicle_id ? vmap.get(i.dispatch_vehicle_id) : null;
    const contact = { name: i.contact_name || '', phone: i.contact_phone || '' };
    return {
      id: i.id, publicNo: i.public_no, place: i.place_name, status: i.status,
      symptoms: util.parseJson(i.symptoms, []), contact, createdAt: i.created_at,
      vehicle: v ? v.name : null, etaMinutes: i.eta_minutes
    };
  });

  const places = await auth.scopePlaces(req.user);
  let placeNames = [];
  if (places !== null) {
    const pm = await placeMap();
    placeNames = places.map((p) => pm.get(p)).filter(Boolean);
  }

  ok(res, {
    incidents: { active, today: todayCount, yesterday: yesterdayCount, avgResponseMinutes: avg, trend, recent },
    volunteers: volStats,
    vehicles: vehStats,
    aeds: aedStats,
    alarms,
    scope: { platform: places === null, placeNames }
  });
}));

/* ============================ 事件 ============================ */

function adminIncidentItem(i, vmap) {
  const v = i.dispatch_vehicle_id && vmap ? vmap.get(i.dispatch_vehicle_id) : null;
  return {
    id: i.id, publicNo: i.public_no, place: i.place_name, status: i.status,
    symptoms: util.parseJson(i.symptoms, []),
    contact: { name: i.contact_name || '', phone: i.contact_phone || '' },
    dispatch: i.dispatch_vehicle_id ? { status: i.dispatch_status || 'dispatched', vehicle: { name: v ? v.name : '已派车辆' }, etaMinutes: i.eta_minutes } : null,
    etaMinutes: i.eta_minutes,
    location: i.lat != null ? { lat: i.lat, lng: i.lng } : null,
    createdAt: i.created_at
  };
}

router.get('/incidents', wrap(async (req, res) => {
  const page = Math.max(1, util.num(req.query.page, 1));
  const pageSize = Math.max(1, Math.min(100, util.num(req.query.pageSize, 20)));
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status)); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  if (req.query.q) {
    where.push('(public_no LIKE ? OR contact_name LIKE ? OR contact_phone LIKE ?)');
    const q = '%' + req.query.q + '%';
    params.push(q, q, q);
  }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const countRows = await db().query('SELECT COUNT(*) AS c FROM incidents' + whereSql, params);
  const total = util.num(countRows[0] && countRows[0].c);
  const rows = await db().query('SELECT * FROM incidents' + whereSql + ' ORDER BY created_at DESC LIMIT ? OFFSET ?',
    params.concat([pageSize, (page - 1) * pageSize]));
  const vehicles = await db().query('SELECT id, name FROM vehicles');
  const vmap = new Map(vehicles.map((v) => [v.id, v]));
  ok(res, { items: rows.map((i) => adminIncidentItem(i, vmap)), total, page, pageSize });
}));

router.get('/incidents/:id', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM incidents WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const inc = rows[0];
  const [events, responses, declines, calls, reporter, responder] = await Promise.all([
    db().query('SELECT * FROM incident_events WHERE incident_id = ? ORDER BY seq ASC', [inc.id]),
    db().query('SELECT ir.*, u.name FROM incident_responses ir LEFT JOIN users u ON u.id = ir.user_id WHERE ir.incident_id = ? ORDER BY ir.at ASC', [inc.id]),
    db().query('SELECT d.*, u.name FROM incident_declines d LEFT JOIN users u ON u.id = d.user_id WHERE d.incident_id = ? ORDER BY d.at ASC', [inc.id]),
    db().query('SELECT * FROM incident_calls WHERE incident_id = ? ORDER BY at ASC', [inc.id]),
    inc.reporter_id ? db().query('SELECT name FROM users WHERE id = ?', [inc.reporter_id]) : Promise.resolve([]),
    inc.responder_id ? db().query('SELECT name FROM users WHERE id = ?', [inc.responder_id]) : Promise.resolve([])
  ]);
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
  const optionsVehicles = await db().query("SELECT * FROM vehicles WHERE status IN ('patrol','idle','available') ORDER BY battery DESC LIMIT 50");
  const optionsVolunteers = await db().query('SELECT vo.*, u.name FROM volunteers vo LEFT JOIN users u ON u.id = vo.user_id WHERE vo.pending = 0 ORDER BY vo.status ASC LIMIT 50');
  const durationMinutes = inc.closed_at
    ? Math.max(1, Math.round((new Date(inc.closed_at) - new Date(inc.created_at)) / 60000))
    : Math.max(0, Math.round((Date.now() - new Date(inc.created_at)) / 60000));
  ok(res, {
    id: inc.id, publicNo: inc.public_no, status: inc.status, place: inc.place_name,
    contact: { name: inc.contact_name || '', phone: inc.contact_phone || '' },
    symptoms: util.parseJson(inc.symptoms, []),
    location: { lat: inc.lat, lng: inc.lng },
    reporter: reporter.length ? { name: reporter[0].name } : null,
    responder: responder.length ? { name: responder[0].name } : null,
    responderAt: inc.responder_at,
    durationMinutes,
    createdAt: inc.created_at, dispatchedAt: inc.dispatched_at, arrivedAt: inc.arrived_at, closedAt: inc.closed_at,
    timeline: events.map((e) => ({ seq: e.seq, type: e.type, at: e.at, payload: util.parseJson(e.payload, {}) })),
    responses: responses.map((r) => ({ userId: r.user_id, name: r.name, kind: r.kind, note: r.note, at: r.at })),
    declines: declines.map((r) => ({ userId: r.user_id, name: r.name, reason: r.reason, at: r.at })),
    calls: calls.map((c) => ({ id: c.id, callerName: c.caller_name, calleeName: c.callee_name, purpose: c.purpose, at: c.at })),
    dispatch: vehicle ? {
      status: inc.dispatch_status || 'dispatched',
      vehicle: { id: vehicle.id, name: vehicle.name, battery: vehicle.battery },
      volunteer: volunteer ? { id: volunteer.id, name: volunteer.name || '志愿者', level: volunteer.level } : null,
      etaMinutes: inc.eta_minutes
    } : null,
    options: {
      vehicles: optionsVehicles.map((v) => ({ id: v.id, name: v.name, battery: v.battery })),
      volunteers: optionsVolunteers.map((v) => ({ id: v.id, name: v.name || '志愿者', level: v.level }))
    }
  });
}));

async function addEvent(incidentId, type, payload) {
  const rows = await db().query('SELECT seq FROM incident_events WHERE incident_id = ? ORDER BY seq DESC LIMIT 1', [incidentId]);
  const seq = rows.length ? Number(rows[0].seq) + 1 : 1;
  await db().query('INSERT INTO incident_events (id, incident_id, seq, type, payload, at) VALUES (?, ?, ?, ?, ?, ?)',
    [util.uid('evt'), incidentId, seq, type, JSON.stringify(payload || {}), util.nowIso()]);
}

router.post('/incidents/:id/dispatch', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM incidents WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const inc = rows[0];
  const { vehicleId, volunteerId } = req.body || {};
  let vehicle = null;
  if (vehicleId) {
    const v = await db().query('SELECT * FROM vehicles WHERE id = ?', [vehicleId]);
    if (v.length) vehicle = v[0];
  }
  if (!vehicle) {
    const v = await db().query("SELECT * FROM vehicles WHERE status IN ('patrol','idle','available') AND battery >= 20 ORDER BY battery DESC LIMIT 1");
    if (v.length) vehicle = v[0];
  }
  let volunteer = null;
  if (volunteerId) {
    const v = await db().query('SELECT vo.*, u.name FROM volunteers vo LEFT JOIN users u ON u.id = vo.user_id WHERE vo.id = ?', [volunteerId]);
    if (v.length) volunteer = v[0];
  }
  const eta = vehicle ? 4 + Math.floor(Math.random() * 6) : null;
  await db().query(
    "UPDATE incidents SET status = 'dispatched', dispatched_at = COALESCE(dispatched_at, ?), dispatch_vehicle_id = ?, dispatch_volunteer_id = ?, dispatch_status = 'dispatched', eta_minutes = ? WHERE id = ?",
    [util.nowIso(), vehicle ? vehicle.id : null, volunteer ? volunteer.id : null, eta, inc.id]);
  if (vehicle) {
    await db().query("UPDATE vehicles SET status = 'dispatching', updated_at = ? WHERE id = ?", [util.nowIso(), vehicle.id]);
    await addEvent(inc.id, 'dispatched', { vehicle: vehicle.name, eta });
  }
  if (volunteer) await addEvent(inc.id, 'volunteer_assigned', { name: volunteer.name || '志愿者' });
  if (inc.reporter_id && vehicle) {
    await auth.notify(inc.reporter_id, '急救车已派出', `${vehicle.name} 预计 ${eta} 分钟到达。`, 'success', 'incident', 'incident', inc.id);
  }
  await auth.audit(req.user, 'incident.dispatch', 'incident', inc.id, inc.place_id, { vehicle: vehicle ? vehicle.name : null, volunteer: volunteer ? volunteerId : null });
  bus.emit('incident.updated', { id: inc.id });
  ok(res, { dispatched: true });
}));

router.post('/incidents/:id/close', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM incidents WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const inc = rows[0];
  const note = (req.body || {}).note || '';
  await db().query("UPDATE incidents SET status = 'closed', closed_at = ? WHERE id = ?", [util.nowIso(), inc.id]);
  if (inc.dispatch_vehicle_id) await db().query("UPDATE vehicles SET status = 'patrol', updated_at = ? WHERE id = ?", [util.nowIso(), inc.dispatch_vehicle_id]);
  if (note) await addEvent(inc.id, 'note', { note });
  await addEvent(inc.id, 'closed', { by: req.user.name });
  await auth.audit(req.user, 'incident.close', 'incident', inc.id, inc.place_id, { note });
  bus.emit('incident.updated', { id: inc.id });
  ok(res, { closed: true });
}));

router.post('/incidents/:id/cancel', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM incidents WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const inc = rows[0];
  const reason = (req.body || {}).reason || '管理员取消';
  await db().query("UPDATE incidents SET status = 'cancelled', closed_at = ?, cancel_reason = ? WHERE id = ?", [util.nowIso(), reason, inc.id]);
  if (inc.dispatch_vehicle_id) await db().query("UPDATE vehicles SET status = 'patrol', updated_at = ? WHERE id = ?", [util.nowIso(), inc.dispatch_vehicle_id]);
  await addEvent(inc.id, 'cancelled', { reason, by: req.user.name });
  await auth.audit(req.user, 'incident.cancel', 'incident', inc.id, inc.place_id, { reason });
  bus.emit('incident.updated', { id: inc.id });
  ok(res, { cancelled: true });
}));

router.post('/incidents/:id/note', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM incidents WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '事件不存在');
  const note = (req.body || {}).note || '';
  if (!note) return fail(res, 400, 'BAD_REQUEST', '请输入备注');
  await addEvent(req.params.id, 'note', { note });
  await auth.audit(req.user, 'incident.note', 'incident', req.params.id, rows[0].place_id, { note });
  bus.emit('incident.updated', { id: req.params.id });
  ok(res, { noted: true });
}));

router.get('/export/incidents.csv', wrap(async (req, res) => {
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status)); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const rows = await db().query('SELECT * FROM incidents' + whereSql + ' ORDER BY created_at DESC LIMIT 5000', params);
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const head = ['事件编号', '状态', '辖区', '联系人', '电话', '症状', '创建时间', '派车时间', '到达时间', '结案时间'].map(esc).join(',');
  const lines = rows.map((i) => [i.public_no, i.status, i.place_name, i.contact_name, i.contact_phone, util.parseJson(i.symptoms, []).join(' / '), i.created_at, i.dispatched_at, i.arrived_at, i.closed_at].map(esc).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="incidents.csv"');
  res.send('\uFEFF' + [head].concat(lines).join('\r\n'));
}));

/* ============================ 车辆 ============================ */

router.get('/vehicles', wrap(async (req, res) => {
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  const rows = await db().query('SELECT * FROM vehicles' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY name ASC', params);
  ok(res, {
    items: rows.map((v) => ({
      id: v.id, name: v.name, model: v.model, placeId: v.place_id, place: v.place_name,
      zone: v.zone, status: v.status, battery: v.battery, range: v.range_km,
      lat: v.lat, lng: v.lng, location: { lat: v.lat, lng: v.lng },
      supplies: util.parseJson(v.supplies, {}), updatedAt: v.updated_at
    }))
  });
}));

const VEHICLE_STATUS = ['patrol', 'idle', 'charging', 'dispatching', 'on_scene'];

router.post('/vehicles', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.placeId) return fail(res, 400, 'BAD_REQUEST', '请填写车辆名称并选择辖区');
  const pm = await placeMap();
  const id = util.uid('veh');
  await db().query(
    `INSERT INTO vehicles (id, name, model, place_id, place_name, status, battery, range_km, zone, lat, lng, supplies, last_seen_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, b.name, b.model || '', b.placeId, pm.get(b.placeId) || '', VEHICLE_STATUS.includes(b.status) ? b.status : 'patrol',
      util.num(b.battery, 100), util.num(b.range, 80), b.zone || '', b.lat != null ? util.num(b.lat) : null, b.lng != null ? util.num(b.lng) : null,
      JSON.stringify(b.supplies || {}), util.nowIso(), util.nowIso()]);
  await auth.audit(req.user, 'vehicle.create', 'vehicle', id, b.placeId, { name: b.name });
  bus.emit('vehicle.updated', { id });
  ok(res, { id });
}));

router.put('/vehicles/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM vehicles WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '车辆不存在');
  const pm = await placeMap();
  await db().query(
    'UPDATE vehicles SET name = ?, model = ?, place_id = ?, place_name = ?, status = ?, battery = ?, range_km = ?, zone = ?, lat = ?, lng = ?, supplies = ?, updated_at = ? WHERE id = ?',
    [b.name || rows[0].name, b.model != null ? b.model : rows[0].model, b.placeId || rows[0].place_id,
      pm.get(b.placeId) || rows[0].place_name, VEHICLE_STATUS.includes(b.status) ? b.status : rows[0].status,
      b.battery != null ? util.num(b.battery) : rows[0].battery, b.range != null ? util.num(b.range) : rows[0].range_km,
      b.zone != null ? b.zone : rows[0].zone, b.lat != null ? util.num(b.lat) : rows[0].lat, b.lng != null ? util.num(b.lng) : rows[0].lng,
      JSON.stringify(b.supplies || util.parseJson(rows[0].supplies, {})), util.nowIso(), req.params.id]);
  await auth.audit(req.user, 'vehicle.update', 'vehicle', req.params.id, b.placeId || rows[0].place_id, {});
  bus.emit('vehicle.updated', { id: req.params.id });
  ok(res, { updated: true });
}));

router.delete('/vehicles/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM vehicles WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'vehicle.delete', 'vehicle', req.params.id, null, {});
  bus.emit('vehicle.updated', { id: req.params.id });
  ok(res, { deleted: true });
}));

router.post('/vehicles/:id/position', wrap(async (req, res) => {
  const b = req.body || {};
  await db().query('UPDATE vehicles SET lat = ?, lng = ?, battery = COALESCE(?, battery), last_seen_at = ?, updated_at = ? WHERE id = ?',
    [b.lat != null ? util.num(b.lat) : null, b.lng != null ? util.num(b.lng) : null,
      b.battery != null ? util.num(b.battery) : null, util.nowIso(), util.nowIso(), req.params.id]);
  bus.emit('vehicle.updated', { id: req.params.id });
  ok(res, { updated: true });
}));

router.post('/vehicles/:id/commands', wrap(async (req, res) => {
  const command = String((req.body || {}).command || '');
  const rows = await db().query('SELECT * FROM vehicles WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '车辆不存在');
  await db().query('INSERT INTO vehicle_commands (id, vehicle_id, command, by_user, at) VALUES (?, ?, ?, ?, ?)',
    [util.uid('cmd'), req.params.id, command, req.user.id, util.nowIso()]);
  const map = { charge: 'charging', recall: 'patrol', dispatch: 'dispatching', return: 'patrol' };
  if (map[command]) await db().query('UPDATE vehicles SET status = ?, updated_at = ? WHERE id = ?', [map[command], util.nowIso(), req.params.id]);
  await auth.audit(req.user, 'vehicle.command', 'vehicle', req.params.id, rows[0].place_id, { command });
  bus.emit('vehicle.updated', { id: req.params.id });
  ok(res, { accepted: true, command });
}));

/* ============================ 志愿者 ============================ */

router.get('/volunteers', wrap(async (req, res) => {
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  if (req.query.pending === '1') where.push('pending = 1');
  const rows = await db().query(
    'SELECT v.*, u.name, u.phone, u.email FROM volunteers v LEFT JOIN users u ON u.id = v.user_id' +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY v.created_at DESC', params);
  ok(res, {
    items: rows.map((v) => ({
      id: v.id, name: v.name, phone: v.phone, email: v.email, placeId: v.place_id, place: v.place_name,
      level: v.level, certs: util.parseJson(v.certs, []), hours: v.hours,
      pending: !!v.pending, status: v.status, duty: !!v.duty
    }))
  });
}));

router.put('/volunteers/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM volunteers WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '志愿者不存在');
  await db().query('UPDATE volunteers SET level = ?, status = ?, certs = ?, duty = ?, pending = ? WHERE id = ?',
    [b.level || rows[0].level, b.status || rows[0].status,
      b.certs ? JSON.stringify(b.certs) : rows[0].certs, b.duty ? 1 : 0, b.pending ? 1 : 0, req.params.id]);
  await auth.audit(req.user, 'volunteer.update', 'volunteer', req.params.id, rows[0].place_id, {});
  ok(res, { updated: true });
}));

router.post('/volunteers/:id/verify', wrap(async (req, res) => {
  const decision = String((req.body || {}).decision || '');
  const approved = decision === 'approved' || decision === 'approve' || decision === 'pass';
  const rows = await db().query('SELECT * FROM volunteers WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '志愿者不存在');
  if (approved) {
    await db().query("UPDATE volunteers SET pending = 0, status = 'offline', level = '认证救护员' WHERE id = ?", [req.params.id]);
    const role = await db().query("SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'volunteer'", [rows[0].user_id]);
    if (!role.length) await db().query("INSERT INTO user_roles (user_id, role, place_id) VALUES (?, 'volunteer', ?)", [rows[0].user_id, rows[0].place_id]);
    await auth.notify(rows[0].user_id, '救护员认证已通过', '您已通过资质审核，可接收附近呼救任务。', 'success', 'volunteer');
  } else {
    await db().query("UPDATE volunteers SET pending = 0, status = 'rejected' WHERE id = ?", [req.params.id]);
    await auth.notify(rows[0].user_id, '救护员认证未通过', '请补充或更新资质材料后重新提交。', 'warning', 'volunteer');
  }
  await auth.audit(req.user, 'volunteer.verify', 'volunteer', req.params.id, rows[0].place_id, { approved });
  ok(res, { verified: approved });
}));

/* ============================ 任务 ============================ */

router.get('/tasks', wrap(async (req, res) => {
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status)); }
  const rows = await db().query('SELECT * FROM tasks' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY start_at DESC, created_at DESC', params);
  const items = [];
  for (const t of rows) {
    const c = await db().query('SELECT COUNT(*) AS c FROM task_assignments WHERE task_id = ?', [t.id]);
    items.push({
      id: t.id, title: t.title, description: t.description, placeId: t.place_id, place: t.place_name,
      start: t.start_at, end: t.end_at, assigned: util.num(c[0] && c[0].c),
      needCount: t.need_count, hours: t.hours, status: t.status
    });
  }
  ok(res, { items });
}));

router.post('/tasks', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.placeId) return fail(res, 400, 'BAD_REQUEST', '请填写标题并选择辖区');
  const pm = await placeMap();
  const id = util.uid('task');
  await db().query(
    'INSERT INTO tasks (id, title, description, place_id, place_name, start_at, end_at, need_count, hours, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.title, b.description || '', b.placeId, pm.get(b.placeId) || '', b.start || null, b.end || null,
      util.num(b.needCount, 1), util.num(b.hours, 1), b.status || 'open', util.nowIso()]);
  await auth.audit(req.user, 'task.create', 'task', id, b.placeId, { title: b.title });
  bus.emit('task.updated', { id });
  ok(res, { id });
}));

router.put('/tasks/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '任务不存在');
  const pm = await placeMap();
  await db().query('UPDATE tasks SET title = ?, description = ?, place_id = ?, place_name = ?, start_at = ?, end_at = ?, need_count = ?, hours = ?, status = ? WHERE id = ?',
    [b.title || rows[0].title, b.description != null ? b.description : rows[0].description, b.placeId || rows[0].place_id,
      pm.get(b.placeId) || rows[0].place_name, b.start || rows[0].start_at, b.end || rows[0].end_at,
      b.needCount != null ? util.num(b.needCount) : rows[0].need_count, b.hours != null ? util.num(b.hours) : rows[0].hours,
      b.status || rows[0].status, req.params.id]);
  await auth.audit(req.user, 'task.update', 'task', req.params.id, b.placeId || rows[0].place_id, {});
  bus.emit('task.updated', { id: req.params.id });
  ok(res, { updated: true });
}));

router.delete('/tasks/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM task_assignments WHERE task_id = ?', [req.params.id]);
  await db().query('DELETE FROM tasks WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'task.delete', 'task', req.params.id, null, {});
  bus.emit('task.updated', { id: req.params.id });
  ok(res, { deleted: true });
}));

router.get('/tasks/:id/assignments', wrap(async (req, res) => {
  const rows = await db().query(
    'SELECT ta.*, u.name, u.phone FROM task_assignments ta LEFT JOIN users u ON u.id = ta.user_id WHERE ta.task_id = ? ORDER BY ta.accepted_at ASC',
    [req.params.id]);
  ok(res, {
    items: rows.map((a) => ({
      id: a.id, name: a.name || '志愿者', phone: a.phone || '', status: a.status,
      acceptedAt: a.accepted_at, checkinAt: a.checkin_at, completedAt: a.completed_at, hours: a.hours
    }))
  });
}));

/* ============================ AED ============================ */

router.get('/aeds', wrap(async (req, res) => {
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status)); }
  const rows = await db().query('SELECT * FROM aeds' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY name ASC', params);
  ok(res, {
    items: rows.map((a) => ({
      id: a.id, name: a.name, placeId: a.place_id, place: a.place_name, address: a.address, hours: a.hours,
      status: a.status, battery: a.battery, electrodeExpiry: a.electrode_expiry, manager: a.manager,
      lat: a.lat, lng: a.lng, location: { lat: a.lat, lng: a.lng },
      lastInspectionAt: a.last_inspection_at
    }))
  });
}));

router.post('/aeds', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.placeId) return fail(res, 400, 'BAD_REQUEST', '请填写设备名称并选择辖区');
  const pm = await placeMap();
  const id = util.uid('aed');
  await db().query(
    'INSERT INTO aeds (id, name, place_id, place_name, address, hours, status, battery, electrode_expiry, manager, lat, lng, last_inspection_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.name, b.placeId, pm.get(b.placeId) || '', b.address || '', b.hours || '', b.status || 'pending',
      util.num(b.battery, 100), b.electrodeExpiry || null, b.manager || '', b.lat != null ? util.num(b.lat) : null, b.lng != null ? util.num(b.lng) : null, null, util.nowIso()]);
  await auth.audit(req.user, 'aed.create', 'aed', id, b.placeId, { name: b.name });
  bus.emit('aed.updated', { id });
  ok(res, { id });
}));

router.put('/aeds/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM aeds WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'AED 不存在');
  const pm = await placeMap();
  await db().query('UPDATE aeds SET name = ?, place_id = ?, place_name = ?, address = ?, hours = ?, status = ?, battery = ?, electrode_expiry = ?, manager = ?, lat = ?, lng = ? WHERE id = ?',
    [b.name || rows[0].name, b.placeId || rows[0].place_id, pm.get(b.placeId) || rows[0].place_name,
      b.address != null ? b.address : rows[0].address, b.hours != null ? b.hours : rows[0].hours,
      b.status || rows[0].status, b.battery != null ? util.num(b.battery) : rows[0].battery,
      b.electrodeExpiry != null ? b.electrodeExpiry : rows[0].electrode_expiry, b.manager != null ? b.manager : rows[0].manager,
      b.lat != null ? util.num(b.lat) : rows[0].lat, b.lng != null ? util.num(b.lng) : rows[0].lng, req.params.id]);
  await auth.audit(req.user, 'aed.update', 'aed', req.params.id, b.placeId || rows[0].place_id, {});
  bus.emit('aed.updated', { id: req.params.id });
  ok(res, { updated: true });
}));

router.delete('/aeds/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM aeds WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'aed.delete', 'aed', req.params.id, null, {});
  bus.emit('aed.updated', { id: req.params.id });
  ok(res, { deleted: true });
}));

router.post('/aeds/:id/inspections', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM aeds WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'AED 不存在');
  const at = util.nowIso();
  await db().query('INSERT INTO aed_inspections (id, aed_id, result, items, volunteer_name, user_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [util.uid('ins'), req.params.id, b.result || 'normal', JSON.stringify(b.items || []), req.user.name, req.user.id, at]);
  await db().query('UPDATE aeds SET last_inspection_at = ?, status = ? WHERE id = ?',
    [at, b.result === 'fault' ? 'fault' : 'normal', req.params.id]);
  await auth.audit(req.user, 'aed.inspect', 'aed', req.params.id, rows[0].place_id, { result: b.result });
  bus.emit('aed.updated', { id: req.params.id });
  ok(res, { inspected: true, at });
}));

router.get('/aeds/:id/inspections', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM aed_inspections WHERE aed_id = ? ORDER BY at DESC LIMIT 50', [req.params.id]);
  ok(res, {
    items: rows.map((i) => ({ id: i.id, at: i.at, result: i.result, items: util.parseJson(i.items, []), volunteer: i.volunteer_name }))
  });
}));

/* ============================ 智能设备 ============================ */

const DEVICE_TYPE_LABEL = { wearable: '可穿戴设备', aed: 'AED 物联网', vehicle: '车载终端', gateway: '急救网关' };
const DEVICE_STATUS_LABEL = { online: '在线', offline: '离线', alarm: '告警', maintenance: '维护中' };

function genCode() { return String(Math.floor(100000 + Math.random() * 900000)); }

async function adminDeviceDetail(id) {
  const rows = await db().query('SELECT * FROM devices WHERE id = ?', [id]);
  if (!rows.length) return null;
  const d = rows[0];
  const tele = await db().query('SELECT * FROM device_telemetry WHERE device_id = ? ORDER BY at DESC LIMIT 30', [d.id]);
  const events = await db().query('SELECT * FROM device_events WHERE device_id = ? ORDER BY created_at DESC LIMIT 30', [d.id]);
  const owner = d.owner_user_id ? await db().query('SELECT name FROM users WHERE id = ?', [d.owner_user_id]) : [];
  let linked = null;
  if (d.ref_id && d.type === 'aed') {
    const r = await db().query('SELECT * FROM aeds WHERE id = ?', [d.ref_id]);
    if (r.length) linked = { kind: 'aed', id: r[0].id, name: r[0].name, status: r[0].status, battery: r[0].battery };
  } else if (d.ref_id && d.type === 'vehicle') {
    const r = await db().query('SELECT * FROM vehicles WHERE id = ?', [d.ref_id]);
    if (r.length) linked = { kind: 'vehicle', id: r[0].id, name: r[0].name, status: r[0].status, battery: r[0].battery };
  }
  return {
    device: {
      id: d.id, name: d.name, type: d.type, typeLabel: DEVICE_TYPE_LABEL[d.type] || d.type,
      status: d.status, statusLabel: DEVICE_STATUS_LABEL[d.status] || d.status,
      place: d.place_name, battery: d.battery, model: d.model, serialNo: d.serial_no,
      refId: d.ref_id, ownerName: owner.length ? owner[0].name : null,
      lastSeenAt: d.last_seen_at, bindCode: d.bind_code, ingestToken: d.ingest_token
    },
    telemetry: tele.map((t) => ({ id: t.id, hr: t.hr, spo2: t.spo2, battery: t.battery, lat: t.lat, lng: t.lng, at: t.at })),
    events: events.map((e) => ({ id: e.id, type: e.type, level: e.level, message: e.message, createdAt: e.created_at })),
    linked
  };
}

router.get('/devices', wrap(async (req, res) => {
  const where = [];
  const params = [];
  const pc = await placeClause(req.user, 'place_id');
  if (pc.sql) { where.push(pc.sql.replace(/^\s*AND\s*/i, '')); params.push(...pc.params); }
  if (req.query.placeId) { where.push('place_id = ?'); params.push(String(req.query.placeId)); }
  if (req.query.type) { where.push('type = ?'); params.push(String(req.query.type)); }
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status)); }
  const rows = await db().query('SELECT d.*, u.name AS owner_name FROM devices d LEFT JOIN users u ON u.id = d.owner_user_id' +
    (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY d.created_at DESC', params);
  ok(res, {
    items: rows.map((d) => ({
      id: d.id, name: d.name, type: d.type, typeLabel: DEVICE_TYPE_LABEL[d.type] || d.type,
      status: d.status, statusLabel: DEVICE_STATUS_LABEL[d.status] || d.status,
      place: d.place_name, battery: d.battery, model: d.model, serialNo: d.serial_no,
      ownerName: d.owner_name, lastSeenAt: d.last_seen_at
    }))
  });
}));

router.post('/devices', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.placeId) return fail(res, 400, 'BAD_REQUEST', '请填写设备名称并选择辖区');
  const pm = await placeMap();
  const id = util.uid('dv');
  const bindCode = genCode();
  const ingestToken = crypto.randomBytes(20).toString('hex');
  await db().query(
    'INSERT INTO devices (id, name, place_id, place_name, type, status, battery, model, serial_no, ref_id, owner_user_id, bind_code, ingest_token, last_seen_at, meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL, ?, ?)',
    [id, b.name, b.placeId, pm.get(b.placeId) || '', b.type || 'wearable', b.status || 'offline',
      b.battery != null ? util.num(b.battery) : 100, b.model || '', b.serialNo || '', b.refId || '',
      bindCode, ingestToken, '{}', util.nowIso()]);
  await auth.audit(req.user, 'device.create', 'device', id, b.placeId, { name: b.name, type: b.type });
  bus.emit('device.updated', { id });
  ok(res, { device: { id, bindCode, ingestToken } });
}));

router.put('/devices/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM devices WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '设备不存在');
  const pm = await placeMap();
  await db().query('UPDATE devices SET name = ?, place_id = ?, place_name = ?, type = ?, status = ?, battery = ?, model = ?, serial_no = ?, ref_id = ? WHERE id = ?',
    [b.name || rows[0].name, b.placeId || rows[0].place_id, pm.get(b.placeId) || rows[0].place_name,
      b.type || rows[0].type, b.status || rows[0].status, b.battery != null ? util.num(b.battery) : rows[0].battery,
      b.model != null ? b.model : rows[0].model, b.serialNo != null ? b.serialNo : rows[0].serial_no,
      b.refId != null ? b.refId : rows[0].ref_id, req.params.id]);
  await auth.audit(req.user, 'device.update', 'device', req.params.id, b.placeId || rows[0].place_id, {});
  bus.emit('device.updated', { id: req.params.id });
  ok(res, { updated: true });
}));

router.delete('/devices/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM device_telemetry WHERE device_id = ?', [req.params.id]);
  await db().query('DELETE FROM device_events WHERE device_id = ?', [req.params.id]);
  await db().query('DELETE FROM devices WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'device.delete', 'device', req.params.id, null, {});
  bus.emit('device.updated', { id: req.params.id });
  ok(res, { deleted: true });
}));

router.get('/devices/:id', wrap(async (req, res) => {
  const d = await adminDeviceDetail(req.params.id);
  if (!d) return fail(res, 404, 'NOT_FOUND', '设备不存在');
  ok(res, d);
}));

router.post('/devices/:id/rotate-token', wrap(async (req, res) => {
  const token = crypto.randomBytes(20).toString('hex');
  await db().query('UPDATE devices SET ingest_token = ? WHERE id = ?', [token, req.params.id]);
  await auth.audit(req.user, 'device.rotate_token', 'device', req.params.id, null, {});
  ok(res, { ingestToken: token });
}));

router.post('/devices/:id/bind-code', wrap(async (req, res) => {
  const code = genCode();
  await db().query('UPDATE devices SET bind_code = ? WHERE id = ?', [code, req.params.id]);
  await auth.audit(req.user, 'device.reset_bind', 'device', req.params.id, null, {});
  ok(res, { bindCode: code });
}));

router.post('/devices/:id/unbind', wrap(async (req, res) => {
  await db().query('UPDATE devices SET owner_user_id = NULL, bind_code = ? WHERE id = ?', [genCode(), req.params.id]);
  await auth.audit(req.user, 'device.unbind', 'device', req.params.id, null, {});
  bus.emit('device.updated', { id: req.params.id });
  ok(res, { unbound: true });
}));

/* ============================ 培训 ============================ */

router.get('/training/sessions', wrap(async (req, res) => {
  const pc = await placeClause(req.user, 'place_id');
  const rows = await db().query('SELECT * FROM training_sessions' + (pc.sql ? ' WHERE 1=1' + pc.sql : '') + ' ORDER BY starts_at DESC', pc.params);
  const items = [];
  for (const s of rows) {
    const enr = await db().query('SELECT COUNT(*) AS c FROM training_enrollments WHERE session_id = ?', [s.id]);
    const comp = await db().query("SELECT COUNT(*) AS c FROM training_enrollments WHERE session_id = ? AND status = 'completed'", [s.id]);
    items.push({
      id: s.id, title: s.title, category: s.category, teacher: s.teacher, place: s.place_name,
      placeId: s.place_id, location: s.location, description: s.description,
      startsAt: s.starts_at, endsAt: s.ends_at, signupDeadline: s.signup_deadline,
      enrolled: util.num(enr[0] && enr[0].c), completed: util.num(comp[0] && comp[0].c),
      quota: s.quota, status: s.status
    });
  }
  ok(res, { items });
}));

router.post('/training/sessions', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.title) return fail(res, 400, 'BAD_REQUEST', '请填写培训名称');
  const pm = await placeMap();
  const id = util.uid('tr');
  await db().query(
    'INSERT INTO training_sessions (id, title, category, place_id, place_name, description, teacher, location, starts_at, ends_at, signup_deadline, quota, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.title, b.category || '', b.placeId || null, b.placeId ? (pm.get(b.placeId) || '') : '全平台',
      b.description || '', b.teacher || '', b.location || '', b.startsAt || null, b.endsAt || null,
      b.signupDeadline || null, util.num(b.quota, 30), b.status || 'open', util.nowIso()]);
  await auth.audit(req.user, 'training.create', 'training', id, b.placeId, { title: b.title });
  ok(res, { id });
}));

router.put('/training/sessions/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM training_sessions WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '培训不存在');
  const pm = await placeMap();
  await db().query('UPDATE training_sessions SET title = ?, category = ?, place_id = ?, place_name = ?, description = ?, teacher = ?, location = ?, starts_at = ?, ends_at = ?, signup_deadline = ?, quota = ?, status = ? WHERE id = ?',
    [b.title || rows[0].title, b.category != null ? b.category : rows[0].category, b.placeId || rows[0].place_id,
      b.placeId ? (pm.get(b.placeId) || '') : '全平台', b.description != null ? b.description : rows[0].description,
      b.teacher != null ? b.teacher : rows[0].teacher, b.location != null ? b.location : rows[0].location,
      b.startsAt || rows[0].starts_at, b.endsAt || rows[0].ends_at, b.signupDeadline || rows[0].signup_deadline,
      b.quota != null ? util.num(b.quota) : rows[0].quota, b.status || rows[0].status, req.params.id]);
  await auth.audit(req.user, 'training.update', 'training', req.params.id, b.placeId || rows[0].place_id, {});
  ok(res, { updated: true });
}));

router.delete('/training/sessions/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM training_enrollments WHERE session_id = ?', [req.params.id]);
  await db().query('DELETE FROM training_sessions WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'training.delete', 'training', req.params.id, null, {});
  ok(res, { deleted: true });
}));

router.get('/training/sessions/:id/enrollments', wrap(async (req, res) => {
  const rows = await db().query(
    'SELECT e.*, u.name, u.phone, u.email FROM training_enrollments e LEFT JOIN users u ON u.id = e.user_id WHERE e.session_id = ? ORDER BY e.enrolled_at ASC',
    [req.params.id]);
  ok(res, {
    items: rows.map((e) => ({ id: e.id, name: e.name || '学员', phone: e.phone || '', email: e.email || '', status: e.status, enrolledAt: e.enrolled_at }))
  });
}));

router.post('/training/enrollments/:id/complete', wrap(async (req, res) => {
  await db().query("UPDATE training_enrollments SET status = 'completed', completed_at = ? WHERE id = ?", [util.nowIso(), req.params.id]);
  ok(res, { completed: true });
}));

/* ============================ 内容运营 ============================ */

router.get('/announcements', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM announcements ORDER BY created_at DESC');
  const pm = await placeMap();
  ok(res, {
    items: rows.map((a) => ({
      id: a.id, title: a.title, body: a.body, level: a.level, pinned: !!a.pinned,
      placeId: a.place_id, place: a.place_id ? (pm.get(a.place_id) || '') : '全平台',
      expiresAt: a.expires_at, createdAt: a.created_at
    }))
  });
}));

router.post('/announcements', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.title) return fail(res, 400, 'BAD_REQUEST', '请填写公告标题');
  const id = util.uid('ann');
  await db().query('INSERT INTO announcements (id, title, body, level, pinned, place_id, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.title, b.body || '', b.level || 'info', b.pinned ? 1 : 0, b.placeId || null, b.expiresAt || null, util.nowIso()]);
  await auth.audit(req.user, 'announcement.create', 'announcement', id, b.placeId, { title: b.title });
  ok(res, { id });
}));

router.put('/announcements/:id', wrap(async (req, res) => {
  const b = req.body || {};
  await db().query('UPDATE announcements SET title = ?, body = ?, level = ?, pinned = ?, place_id = ?, expires_at = ? WHERE id = ?',
    [b.title, b.body || '', b.level || 'info', b.pinned ? 1 : 0, b.placeId || null, b.expiresAt || null, req.params.id]);
  await auth.audit(req.user, 'announcement.update', 'announcement', req.params.id, b.placeId, {});
  ok(res, { updated: true });
}));

router.delete('/announcements/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM announcements WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'announcement.delete', 'announcement', req.params.id, null, {});
  ok(res, { deleted: true });
}));

router.get('/quiz/questions', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM quiz_questions ORDER BY id ASC');
  ok(res, {
    items: rows.map((q) => ({
      id: q.id, category: q.category, question: q.question,
      options: util.parseJson(q.options, []), answerIndex: q.answer_index, explanation: q.explanation
    }))
  });
}));

router.post('/quiz/questions', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.question || !Array.isArray(b.options) || b.options.length < 2) return fail(res, 400, 'BAD_REQUEST', '请填写题干与至少两个选项');
  const id = util.uid('q');
  await db().query('INSERT INTO quiz_questions (id, category, question, options, answer_index, explanation) VALUES (?, ?, ?, ?, ?, ?)',
    [id, b.category || '基础急救', b.question, JSON.stringify(b.options), util.num(b.answerIndex), b.explanation || '']);
  await auth.audit(req.user, 'quiz.create', 'quiz', id, null, {});
  ok(res, { id });
}));

router.put('/quiz/questions/:id', wrap(async (req, res) => {
  const b = req.body || {};
  await db().query('UPDATE quiz_questions SET category = ?, question = ?, options = ?, answer_index = ?, explanation = ? WHERE id = ?',
    [b.category || '基础急救', b.question, JSON.stringify(b.options || []), util.num(b.answerIndex), b.explanation || '', req.params.id]);
  await auth.audit(req.user, 'quiz.update', 'quiz', req.params.id, null, {});
  ok(res, { updated: true });
}));

router.delete('/quiz/questions/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM quiz_questions WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'quiz.delete', 'quiz', req.params.id, null, {});
  ok(res, { deleted: true });
}));

router.get('/quiz/attempts', wrap(async (req, res) => {
  const rows = await db().query(
    'SELECT a.*, u.name, u.phone FROM quiz_attempts a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 200');
  ok(res, {
    items: rows.map((a) => ({ id: a.id, name: a.name || '用户', phone: a.phone || '', score: a.score, total: a.total, passed: !!a.passed, createdAt: a.created_at }))
  });
}));

/* ============================ 救护员认证 ============================ */

function applicationItem(a, pm) {
  return {
    id: a.id, userId: a.user_id, realName: a.real_name, phone: a.phone,
    placeId: a.place_id, place: a.place_name || (a.place_id && pm ? pm.get(a.place_id) : '') || '',
    certType: a.cert_type, certNo: a.cert_no, certIssuer: a.cert_issuer,
    status: a.status, reviewNote: a.review_note, createdAt: a.created_at, reviewedAt: a.reviewed_at,
    certImage: a.cert_image, hasImage: !!a.cert_image
  };
}

router.get('/rescuer-applications', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM rescuer_applications ORDER BY created_at DESC LIMIT 200');
  const pm = await placeMap();
  ok(res, { items: rows.map((a) => applicationItem(a, pm)) });
}));

router.get('/rescuer-applications/:id', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM rescuer_applications WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '申请不存在');
  const pm = await placeMap();
  const a = applicationItem(rows[0], pm);
  ok(res, Object.assign({}, a));
}));

router.post('/rescuer-applications/:id/review', wrap(async (req, res) => {
  const b = req.body || {};
  const decision = b.decision === 'approved' ? 'approved' : 'rejected';
  const rows = await db().query('SELECT * FROM rescuer_applications WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '申请不存在');
  const app = rows[0];
  await db().query('UPDATE rescuer_applications SET status = ?, review_note = ?, reviewer_id = ?, reviewed_at = ? WHERE id = ?',
    [decision, b.note || '', req.user.id, util.nowIso(), req.params.id]);
  if (decision === 'approved') {
    const vol = await db().query('SELECT * FROM volunteers WHERE user_id = ?', [app.user_id]);
    if (vol.length) {
      await db().query("UPDATE volunteers SET pending = 0, status = 'offline', place_id = ?, place_name = ?, certs = ?, level = '认证救护员' WHERE id = ?",
        [app.place_id, app.place_name, JSON.stringify([app.cert_type].filter(Boolean)), vol[0].id]);
    } else {
      await db().query('INSERT INTO volunteers (id, user_id, place_id, place_name, level, status, duty, pending, hours, certs, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)',
        [util.uid('vol'), app.user_id, app.place_id, app.place_name, '认证救护员', 'offline', JSON.stringify([app.cert_type].filter(Boolean)), util.nowIso()]);
    }
    const role = await db().query("SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'volunteer'", [app.user_id]);
    if (!role.length) await db().query("INSERT INTO user_roles (user_id, role, place_id) VALUES (?, 'volunteer', ?)", [app.user_id, app.place_id]);
    await auth.notify(app.user_id, '救护员认证已通过', '您的救护员认证申请已通过，可接收附近呼救。', 'success', 'volunteer');
  } else {
    await auth.notify(app.user_id, '救护员认证未通过', b.note || '请补充资质材料后重新提交。', 'warning', 'volunteer');
  }
  await auth.audit(req.user, 'rescuer.review', 'rescuer_application', req.params.id, app.place_id, { decision, note: b.note || '' });
  ok(res, { reviewed: true });
}));

/* ============================ 组织架构 ============================ */

router.get('/places', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM places ORDER BY level ASC, name ASC');
  const items = [];
  for (const p of rows) {
    const [users, vols, vehs, aeds] = await Promise.all([
      db().query('SELECT COUNT(DISTINCT user_id) AS c FROM user_roles WHERE place_id = ?', [p.id]),
      db().query('SELECT COUNT(*) AS c FROM volunteers WHERE place_id = ?', [p.id]),
      db().query('SELECT COUNT(*) AS c FROM vehicles WHERE place_id = ?', [p.id]),
      db().query('SELECT COUNT(*) AS c FROM aeds WHERE place_id = ?', [p.id])
    ]);
    items.push({
      id: p.id, name: p.name, type: p.type, parentId: p.parent_id, level: p.level,
      counts: {
        users: util.num(users[0] && users[0].c), volunteers: util.num(vols[0] && vols[0].c),
        vehicles: util.num(vehs[0] && vehs[0].c), aeds: util.num(aeds[0] && aeds[0].c)
      },
      center: { lat: p.center_lat, lng: p.center_lng }
    });
  }
  ok(res, { items });
}));

router.post('/places', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name) return fail(res, 400, 'BAD_REQUEST', '请填写辖区名称');
  let level = 1;
  if (b.parentId) {
    const p = await db().query('SELECT * FROM places WHERE id = ?', [b.parentId]);
    if (p.length) level = Number(p[0].level) + 1;
  }
  const id = util.uid('place');
  await db().query('INSERT INTO places (id, name, type, parent_id, level, center_lat, center_lng) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, b.name, b.type || 'community', b.parentId || null, level, b.centerLat != null ? util.num(b.centerLat) : null, b.centerLng != null ? util.num(b.centerLng) : null]);
  await auth.audit(req.user, 'place.create', 'place', id, id, { name: b.name });
  ok(res, { id });
}));

router.put('/places/:id', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM places WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '辖区不存在');
  await db().query('UPDATE places SET name = ?, type = ?, center_lat = ?, center_lng = ? WHERE id = ?',
    [b.name || rows[0].name, b.type || rows[0].type,
      b.centerLat != null ? util.num(b.centerLat) : rows[0].center_lat,
      b.centerLng != null ? util.num(b.centerLng) : rows[0].center_lng, req.params.id]);
  await auth.audit(req.user, 'place.update', 'place', req.params.id, req.params.id, {});
  ok(res, { updated: true });
}));

router.delete('/places/:id', wrap(async (req, res) => {
  await db().query('DELETE FROM places WHERE id = ?', [req.params.id]);
  await auth.audit(req.user, 'place.delete', 'place', req.params.id, null, {});
  ok(res, { deleted: true });
}));

/* ============================ 用户 ============================ */

router.get('/users', wrap(async (req, res) => {
  const page = Math.max(1, util.num(req.query.page, 1));
  const pageSize = Math.max(1, Math.min(100, util.num(req.query.pageSize, 20)));
  const where = [];
  const params = [];
  if (req.query.q) {
    where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ?)');
    const q = '%' + req.query.q + '%';
    params.push(q, q, q);
  }
  if (req.query.role) {
    where.push('id IN (SELECT user_id FROM user_roles WHERE role = ?)');
    params.push(String(req.query.role));
  }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const countRows = await db().query('SELECT COUNT(*) AS c FROM users' + whereSql, params);
  const total = util.num(countRows[0] && countRows[0].c);
  const rows = await db().query('SELECT * FROM users' + whereSql + ' ORDER BY created_at DESC LIMIT ? OFFSET ?',
    params.concat([pageSize, (page - 1) * pageSize]));
  const items = [];
  for (const u of rows) {
    const roles = await db().query('SELECT role, place_id FROM user_roles WHERE user_id = ?', [u.id]);
    items.push({
      id: u.id, name: u.name, phone: u.phone, email: u.email, disabled: !!u.disabled,
      roles: roles.map((r) => ({ role: r.role, placeId: r.place_id })), createdAt: u.created_at
    });
  }
  ok(res, { items, total, page, pageSize });
}));

router.post('/users', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.phone || !b.password) return fail(res, 400, 'BAD_REQUEST', '请填写姓名、手机号与初始密码');
  const exists = await db().query('SELECT id FROM users WHERE phone = ?', [b.phone]);
  if (exists.length) return fail(res, 409, 'PHONE_EXISTS', '该手机号已存在');
  const id = util.uid('u');
  await db().query('INSERT INTO users (id, name, phone, email, password_hash, disabled, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    [id, b.name, b.phone, b.email || null, util.hashPassword(b.password), util.nowIso()]);
  const roles = Array.isArray(b.roles) && b.roles.length ? b.roles : [{ role: 'citizen', placeId: b.placeId || null }];
  for (const r of roles) await db().query('INSERT INTO user_roles (user_id, role, place_id) VALUES (?, ?, ?)', [id, r.role, r.placeId || b.placeId || null]);
  await auth.audit(req.user, 'user.create', 'user', id, b.placeId, { name: b.name });
  ok(res, { id });
}));

router.put('/users/:id/roles', wrap(async (req, res) => {
  const roles = (req.body || {}).roles || [];
  if (!roles.length) return fail(res, 400, 'BAD_REQUEST', '至少保留一个角色');
  await db().query('DELETE FROM user_roles WHERE user_id = ?', [req.params.id]);
  for (const r of roles) await db().query('INSERT INTO user_roles (user_id, role, place_id) VALUES (?, ?, ?)', [req.params.id, r.role, r.placeId || null]);
  await auth.audit(req.user, 'user.roles', 'user', req.params.id, null, { roles });
  ok(res, { updated: true });
}));

router.post('/users/:id/password', wrap(async (req, res) => {
  const pwd = (req.body || {}).password || '';
  if (String(pwd).length < 6) return fail(res, 400, 'WEAK_PASSWORD', '密码至少 6 位');
  await db().query('UPDATE users SET password_hash = ? WHERE id = ?', [util.hashPassword(pwd), req.params.id]);
  await db().query('DELETE FROM auth_tokens WHERE user_id = ?', [req.params.id]);
  await auth.audit(req.user, 'user.password', 'user', req.params.id, null, {});
  ok(res, { updated: true });
}));

router.patch('/users/:id', wrap(async (req, res) => {
  const disabled = (req.body || {}).disabled ? 1 : 0;
  await db().query('UPDATE users SET disabled = ? WHERE id = ?', [disabled, req.params.id]);
  if (disabled) await db().query('DELETE FROM auth_tokens WHERE user_id = ?', [req.params.id]);
  await auth.audit(req.user, 'user.toggle', 'user', req.params.id, null, { disabled });
  ok(res, { updated: true });
}));

/* ============================ 角色与权限 ============================ */

router.get('/permissions', wrap(async (req, res) => {
  ok(res, { modules: dbmod.MODULES });
}));

router.get('/roles', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM roles ORDER BY is_system DESC, code ASC');
  const items = [];
  for (const r of rows) {
    const c = await db().query('SELECT COUNT(*) AS c FROM user_roles WHERE role = ?', [r.code]);
    items.push({
      code: r.code, name: r.name, description: r.description, isSystem: !!r.is_system,
      users: util.num(c[0] && c[0].c), permissions: util.parseJson(r.permissions, [])
    });
  }
  ok(res, { items });
}));

router.post('/roles', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name) return fail(res, 400, 'BAD_REQUEST', '请填写角色名称');
  let code = String(b.code || '').trim();
  if (!/^[a-z0-9_]{2,32}$/.test(code)) code = 'role_' + crypto.randomBytes(3).toString('hex');
  const exists = await db().query('SELECT code FROM roles WHERE code = ?', [code]);
  if (exists.length) return fail(res, 409, 'CODE_EXISTS', '角色标识已存在');
  await db().query('INSERT INTO roles (code, name, description, is_system, permissions) VALUES (?, ?, ?, 0, ?)',
    [code, b.name, b.description || '', JSON.stringify(b.permissions || [])]);
  await auth.audit(req.user, 'role.create', 'role', code, null, { name: b.name });
  ok(res, { code });
}));

router.put('/roles/:code', wrap(async (req, res) => {
  const b = req.body || {};
  const rows = await db().query('SELECT * FROM roles WHERE code = ?', [req.params.code]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '角色不存在');
  await db().query('UPDATE roles SET name = ?, description = ?, permissions = ? WHERE code = ?',
    [b.name || rows[0].name, b.description != null ? b.description : rows[0].description,
      JSON.stringify(b.permissions || util.parseJson(rows[0].permissions, [])), req.params.code]);
  await auth.audit(req.user, 'role.update', 'role', req.params.code, null, {});
  ok(res, { updated: true });
}));

router.delete('/roles/:code', wrap(async (req, res) => {
  const rows = await db().query('SELECT * FROM roles WHERE code = ?', [req.params.code]);
  if (!rows.length) return fail(res, 404, 'NOT_FOUND', '角色不存在');
  if (rows[0].is_system) return fail(res, 400, 'SYSTEM_ROLE', '系统角色不可删除');
  await db().query('DELETE FROM roles WHERE code = ?', [req.params.code]);
  await db().query('DELETE FROM user_roles WHERE role = ?', [req.params.code]);
  await auth.audit(req.user, 'role.delete', 'role', req.params.code, null, {});
  ok(res, { deleted: true });
}));

/* ============================ 通知中心 ============================ */

router.get('/notifications', wrap(async (req, res) => {
  const limit = Math.max(1, Math.min(200, util.num(req.query.pageSize, 100)));
  const where = ['user_id = ?'];
  const params = [req.user.id];
  if (req.query.level) { where.push('level = ?'); params.push(String(req.query.level)); }
  const rows = await db().query('SELECT * FROM notifications WHERE ' + where.join(' AND ') + ' ORDER BY created_at DESC LIMIT ?', params.concat([limit]));
  const unread = await db().query('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0', [req.user.id]);
  ok(res, {
    items: rows.map((n) => ({ id: n.id, title: n.title, body: n.body, level: n.level, type: n.type, read: !!n.read, createdAt: n.created_at })),
    unread: util.num(unread[0] && unread[0].c)
  });
}));

router.get('/notifications/unread-count', wrap(async (req, res) => {
  const r = await db().query('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0', [req.user.id]);
  ok(res, { unread: util.num(r[0] && r[0].c) });
}));

router.post('/notifications', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.title) return fail(res, 400, 'BAD_REQUEST', '请填写通知标题');
  const roleFilter = Array.isArray(b.roles) ? b.roles : [];
  let users;
  if (roleFilter.length) {
    const placeholders = roleFilter.map(() => '?').join(',');
    users = await db().query(`SELECT DISTINCT user_id FROM user_roles WHERE role IN (${placeholders})` + (b.placeId ? ' AND place_id = ?' : ''),
      b.placeId ? roleFilter.concat([b.placeId]) : roleFilter);
  } else if (b.placeId) {
    users = await db().query('SELECT DISTINCT user_id FROM user_roles WHERE place_id = ?', [b.placeId]);
  } else {
    users = await db().query('SELECT id AS user_id FROM users');
  }
  let sent = 0;
  for (const u of users) {
    await auth.notify(u.user_id, b.title, b.body || '', b.level || 'info', 'admin', null, null);
    sent += 1;
  }
  if (!users.some((u) => u.user_id === req.user.id)) {
    await auth.notify(req.user.id, b.title, b.body || '', b.level || 'info', 'admin', null, null);
  }
  await auth.audit(req.user, 'notification.send', 'notification', null, b.placeId, { title: b.title, roles: roleFilter, sent });
  ok(res, { sent });
}));

router.post('/notifications/:id/read', wrap(async (req, res) => {
  await db().query('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  ok(res, { read: true });
}));

router.post('/notifications/read-all', wrap(async (req, res) => {
  await db().query('UPDATE notifications SET read = 1 WHERE user_id = ?', [req.user.id]);
  ok(res, { read: true });
}));

/* ============================ 审计 ============================ */

router.get('/audit', wrap(async (req, res) => {
  const page = Math.max(1, util.num(req.query.page, 1));
  const pageSize = Math.max(1, Math.min(100, util.num(req.query.pageSize, 30)));
  const where = [];
  const params = [];
  if (req.query.q) {
    where.push('(action LIKE ? OR entity LIKE ? OR user_name LIKE ?)');
    const q = '%' + req.query.q + '%';
    params.push(q, q, q);
  }
  if (req.query.entity) { where.push('entity = ?'); params.push(String(req.query.entity)); }
  if (req.query.from) { where.push('at >= ?'); params.push(String(req.query.from)); }
  if (req.query.to) { where.push('at <= ?'); params.push(String(req.query.to) + 'T23:59:59.999Z'); }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const countRows = await db().query('SELECT COUNT(*) AS c FROM audit_logs' + whereSql, params);
  const total = util.num(countRows[0] && countRows[0].c);
  const rows = await db().query('SELECT * FROM audit_logs' + whereSql + ' ORDER BY at DESC LIMIT ? OFFSET ?',
    params.concat([pageSize, (page - 1) * pageSize]));
  ok(res, {
    items: rows.map((r) => ({
      id: r.id, at: r.at, user: r.user_name, action: r.action, entity: r.entity,
      entityId: r.entity_id, placeId: r.place_id, payload: util.parseJson(r.payload, {})
    })),
    total, page, pageSize
  });
}));

/* ============================ 设置 ============================ */

router.get('/settings', wrap(async (req, res) => {
  const amapKey = await dbmod.getSetting('amapKey', '');
  const amapSecurityCode = await dbmod.getSetting('amapSecurityCode', '');
  const organizationName = await dbmod.getSetting('organizationName', '智护方舟');
  const pushEnabled = await dbmod.getSetting('pushEnabled', true);
  const tel = await dbmod.getSetting('telephony', {});
  const aiCfg = await ai.getAiConfig();
  ok(res, {
    amapKey, amapSecurityCode, organizationName, pushEnabled,
    telephony: {
      provider: tel.provider || 'system', poolKey: tel.poolKey || '',
      accessKeyId: tel.accessKeyId ? String(tel.accessKeyId).slice(0, 6) + '••••' : '',
      regionId: tel.regionId || 'cn-hangzhou', expireMinutes: tel.expireMinutes || 30,
      recording: !!tel.recording, callbackToken: tel.callbackToken || '',
      configured: tel.provider === 'aliyun' && !!tel.poolKey
    },
    ai: { provider: aiCfg.provider, model: aiCfg.model, baseUrl: aiCfg.baseUrl, hasKey: !!aiCfg.apiKey }
  });
}));

router.put('/settings', wrap(async (req, res) => {
  const b = req.body || {};
  if (b.amapKey !== undefined) await dbmod.setSetting('amapKey', String(b.amapKey || ''));
  if (b.amapSecurityCode !== undefined) await dbmod.setSetting('amapSecurityCode', String(b.amapSecurityCode || ''));
  if (b.organizationName !== undefined) await dbmod.setSetting('organizationName', String(b.organizationName || ''));
  if (b.pushEnabled !== undefined) await dbmod.setSetting('pushEnabled', !!b.pushEnabled);
  if (b.telephony) {
    const cur = await dbmod.getSetting('telephony', {});
    const next = Object.assign({}, cur, b.telephony);
    if (!b.telephony.accessKeySecret) next.accessKeySecret = cur.accessKeySecret || '';
    await dbmod.setSetting('telephony', next);
  }
  if (b.ai) {
    const cur = await dbmod.getSetting('ai', {});
    const next = {
      provider: b.ai.provider || cur.provider || 'deepseek',
      baseUrl: b.ai.baseUrl || cur.baseUrl || 'https://api.deepseek.com',
      model: b.ai.model || cur.model || 'deepseek-chat',
      apiKey: b.ai.apiKey ? String(b.ai.apiKey) : (cur.apiKey || '')
    };
    await dbmod.setSetting('ai', next);
  }
  await auth.audit(req.user, 'setting.update', 'setting', null, null, { keys: Object.keys(b) });
  ok(res, { saved: true });
}));

router.get('/map-config', wrap(async (req, res) => {
  ok(res, { key: await dbmod.getSetting('amapKey', ''), securityCode: await dbmod.getSetting('amapSecurityCode', '') });
}));

router.post('/legal', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.version || !b.body) return fail(res, 400, 'BAD_REQUEST', '请填写版本号与协议正文');
  const exists = await db().query('SELECT version FROM legal_versions WHERE version = ?', [b.version]);
  if (exists.length) {
    await db().query('UPDATE legal_versions SET body = ?, published_at = ? WHERE version = ?', [b.body, util.nowIso(), b.version]);
  } else {
    await db().query('INSERT INTO legal_versions (version, body, published_at) VALUES (?, ?, ?)', [b.version, b.body, util.nowIso()]);
  }
  await auth.audit(req.user, 'legal.publish', 'legal', b.version, null, {});
  ok(res, { published: true });
}));

/* ============================ 数据维护 ============================ */

router.post('/maintenance/clear', wrap(async (req, res) => {
  const b = req.body || {};
  if (b.confirm !== 'CLEAR') return fail(res, 400, 'CONFIRM_REQUIRED', '请输入 CLEAR 确认');
  const targets = Array.isArray(b.targets) ? b.targets : [];
  const cleared = [];
  for (const t of targets) {
    if (t === 'incidents') {
      await db().query('DELETE FROM incident_events');
      await db().query('DELETE FROM incident_responses');
      await db().query('DELETE FROM incident_declines');
      await db().query('DELETE FROM incident_calls');
      await db().query('DELETE FROM incidents');
    } else if (t === 'notifications') {
      await db().query('DELETE FROM notifications');
      await db().query('DELETE FROM push_tokens');
    } else if (t === 'tasks') {
      await db().query('DELETE FROM task_assignments');
      await db().query('DELETE FROM tasks');
    } else if (t === 'devices') {
      await db().query('DELETE FROM device_telemetry');
      await db().query('DELETE FROM device_events');
    } else if (t === 'audit') {
      await db().query('DELETE FROM audit_logs');
    }
    cleared.push(t);
  }
  await auth.audit(req.user, 'maintenance.clear', 'setting', null, null, { cleared });
  ok(res, { cleared });
}));

module.exports = router;
