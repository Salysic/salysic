'use strict';
/* 管理后台：车辆、AED、任务与志愿者资源管理 */
const express = require('express');
const db = require('../db');
const security = require('../security');
const notify = require('../notify');
const { authRequired, canPlace, audit, id, now } = require('../middleware/auth');

const router = express.Router();

function placeName(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}
function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function coord(v, fallback) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function json(v, fallback) {
  if (v === undefined || v === null) return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return fallback; }
}
function vehicleView(v) {
  return {
    id: v.id, name: v.name, placeId: v.place_id, place: placeName(v.place_id),
    model: v.model, status: v.status, battery: v.battery,
    location: { lat: v.lat, lng: v.lng }, range: v.range_km, zone: v.zone,
    supplies: json(v.supplies_json, {}), etaMinutes: v.eta_minutes, updatedAt: v.updated_at
  };
}
function aedView(a) {
  return {
    id: a.id, name: a.name, placeId: a.place_id, place: placeName(a.place_id),
    address: a.address, hours: a.hours, status: a.status, battery: a.battery_pct,
    electrodeExpiry: a.electrode_expiry, manager: a.manager_name,
    location: { lat: a.lat, lng: a.lng }, lastInspectionAt: a.last_inspection_at, updatedAt: a.updated_at
  };
}
function taskView(t) {
  const assigned = db.get().prepare('SELECT COUNT(*) AS n FROM task_assignments WHERE task_id = ?').get(t.id);
  const completed = db.get().prepare("SELECT COUNT(*) AS n FROM task_assignments WHERE task_id = ? AND status = 'completed'").get(t.id);
  return {
    id: t.id, placeId: t.place_id, place: placeName(t.place_id), title: t.title, description: t.description,
    start: t.scheduled_start, end: t.scheduled_end, needCount: t.need_count, hours: t.hours, status: t.status,
    assigned: Number(assigned.n), completed: Number(completed.n)
  };
}

/* ---------------- 车辆 ---------------- */
router.get('/vehicles', authRequired, security.requirePermission('vehicle.view'), (req, res) => {
  let rows = db.get().prepare('SELECT * FROM vehicles ORDER BY place_id, name').all().filter((v) => canPlace(req.user, v.place_id));
  if (req.query.placeId) rows = rows.filter((v) => v.place_id === req.query.placeId);
  if (req.query.status) rows = rows.filter((v) => v.status === req.query.status);
  res.json({ ok: true, data: { items: rows.map(vehicleView) } });
});

router.post('/vehicles', authRequired, security.requirePermission('vehicle.edit'), (req, res) => {
  const b = req.body || {};
  const placeId = b.placeId;
  if (!placeId || !db.get().prepare('SELECT id FROM places WHERE id = ?').get(placeId)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请选择有效辖区' });
  }
  if (!canPlace(req.user, placeId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区新增车辆' });
  if (!b.name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写车辆名称' });
  const vid = String(b.id || id('veh')).replace(/[^a-zA-Z0-9_-]/g, '');
  const status = ['patrol', 'idle', 'charging', 'dispatching', 'on_scene'].includes(b.status) ? b.status : 'patrol';
  db.get().prepare(`INSERT INTO vehicles (id,place_id,name,model,status,battery,lat,lng,range_km,zone,supplies_json,eta_minutes,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(vid, placeId, b.name, b.model || '', status, Math.max(0, Math.min(100, num(b.battery, 100))),
      coord(b.lat, null), coord(b.lng, null), num(b.range, 0), b.zone || '',
      JSON.stringify(b.supplies || { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 }), null, now());
  audit(req.user.id, 'vehicle.create', 'vehicle', vid, placeId, { name: b.name });
  res.status(201).json({ ok: true, data: { id: vid } });
});

router.put('/vehicles/:id', authRequired, security.requirePermission('vehicle.edit'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '车辆不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该车辆' });
  const b = req.body || {};
  const nextPlace = b.placeId || v.place_id;
  if (!canPlace(req.user, nextPlace)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权调整到该辖区' });
  db.get().prepare(`UPDATE vehicles SET place_id=?, name=?, model=?, status=?, battery=?, lat=?, lng=?, range_km=?, zone=?, supplies_json=?, updated_at=? WHERE id=?`)
    .run(nextPlace, b.name || v.name, b.model === undefined ? v.model : b.model,
      b.status || v.status, b.battery === undefined ? v.battery : Math.max(0, Math.min(100, num(b.battery, v.battery))),
      b.lat === undefined ? v.lat : coord(b.lat, v.lat), b.lng === undefined ? v.lng : coord(b.lng, v.lng),
      b.range === undefined ? v.range_km : num(b.range, v.range_km), b.zone === undefined ? v.zone : b.zone,
      JSON.stringify(b.supplies === undefined ? json(v.supplies_json, {}) : b.supplies), now(), v.id);
  audit(req.user.id, 'vehicle.update', 'vehicle', v.id, nextPlace, {});
  res.json({ ok: true, data: { id: v.id } });
});

router.delete('/vehicles/:id', authRequired, security.requirePermission('vehicle.edit'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '车辆不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该车辆' });
  const active = db.get().prepare(`SELECT COUNT(*) AS n FROM dispatches d JOIN incidents i ON i.id = d.incident_id
    WHERE d.vehicle_id = ? AND i.status IN ('dispatched','enroute','arrived')`).get(v.id);
  if (Number(active.n) > 0) return res.status(409).json({ ok: false, code: 'VEHICLE_DISPATCHING', message: '车辆正在执行任务，不能删除' });
  db.get().prepare('DELETE FROM vehicle_commands WHERE vehicle_id = ?').run(v.id);
  db.get().prepare('DELETE FROM vehicle_positions WHERE vehicle_id = ?').run(v.id);
  db.get().prepare('DELETE FROM vehicles WHERE id = ?').run(v.id);
  audit(req.user.id, 'vehicle.delete', 'vehicle', v.id, v.place_id, { name: v.name });
  res.json({ ok: true, data: { deleted: true } });
});

router.post('/vehicles/:id/position', authRequired, security.requirePermission('vehicle.edit'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '车辆不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权更新该车辆' });
  const b = req.body || {};
  const lat = num(b.lat, v.lat);
  const lng = num(b.lng, v.lng);
  const battery = b.battery === undefined ? v.battery : Math.max(0, Math.min(100, num(b.battery, v.battery)));
  db.get().prepare('UPDATE vehicles SET lat=?, lng=?, battery=?, updated_at=? WHERE id=?').run(lat, lng, battery, now(), v.id);
  db.get().prepare('INSERT INTO vehicle_positions (id,vehicle_id,lat,lng,battery,source,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id('pos'), v.id, lat, lng, battery, b.source || 'manual', now());
  if (battery <= 40 && v.battery > 40) {
    notify.notifyPlaceStaff(v.place_id, {
      type: 'vehicle.low_battery', level: 'warning',
      title: '车辆低电量', body: v.name + ' 电量降至 ' + battery + '%，请及时安排充电。',
      entityType: 'vehicle', entityId: v.id
    }, ['vehicle.view']);
  }
  audit(req.user.id, 'vehicle.position', 'vehicle', v.id, v.place_id, { lat, lng, battery });
  res.json({ ok: true, data: { id: v.id, lat, lng, battery } });
});

router.post('/vehicles/:id/commands', authRequired, security.requirePermission('vehicle.command'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '车辆不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该车辆' });
  const command = (req.body || {}).command;
  if (!['dispatch', 'recall', 'charge'].includes(command)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '不支持的命令' });
  }
  if (command === 'dispatch' && v.battery <= 40) {
    return res.status(409).json({ ok: false, code: 'VEHICLE_LOW_BATTERY', message: '车辆电量低于 40%，不能派车' });
  }
  const status = command === 'dispatch' ? 'dispatching' : command === 'charge' ? 'charging' : 'patrol';
  db.get().prepare('UPDATE vehicles SET status=?, eta_minutes=? , updated_at=? WHERE id=?')
    .run(status, command === 'recall' ? null : v.eta_minutes, now(), v.id);
  db.get().prepare('INSERT INTO vehicle_commands (id,vehicle_id,command,status,actor_id,created_at) VALUES (?,?,?,?,?,?)')
    .run(id('cmd'), v.id, command, 'accepted', req.user.id, now());
  audit(req.user.id, 'vehicle.command', 'vehicle', v.id, v.place_id, { command });
  res.json({ ok: true, data: { vehicleId: v.id, command, status } });
});

router.get('/vehicles/:id/positions', authRequired, security.requirePermission('vehicle.view'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '车辆不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该车辆' });
  const rows = db.get().prepare('SELECT * FROM vehicle_positions WHERE vehicle_id = ? ORDER BY created_at DESC LIMIT 50').all(v.id);
  res.json({ ok: true, data: { items: rows.map((p) => ({ lat: p.lat, lng: p.lng, battery: p.battery, source: p.source, at: p.created_at })) } });
});

/* ---------------- AED ---------------- */
router.get('/aeds', authRequired, security.requirePermission('aed.view'), (req, res) => {
  let rows = db.get().prepare('SELECT * FROM aeds ORDER BY place_id, name').all().filter((a) => canPlace(req.user, a.place_id));
  if (req.query.placeId) rows = rows.filter((a) => a.place_id === req.query.placeId);
  if (req.query.status) rows = rows.filter((a) => a.status === req.query.status);
  res.json({ ok: true, data: { items: rows.map(aedView) } });
});

router.post('/aeds', authRequired, security.requirePermission('aed.edit'), (req, res) => {
  const b = req.body || {};
  if (!b.placeId || !db.get().prepare('SELECT id FROM places WHERE id = ?').get(b.placeId)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请选择有效辖区' });
  }
  if (!canPlace(req.user, b.placeId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区新增 AED' });
  if (!b.name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写设备名称' });
  const aid = String(b.id || id('aed')).replace(/[^a-zA-Z0-9_-]/g, '');
  db.get().prepare(`INSERT INTO aeds (id,place_id,name,address,hours,status,battery_pct,electrode_expiry,manager_name,lat,lng,last_inspection_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(aid, b.placeId, b.name, b.address || '', b.hours || '', b.status || 'pending',
      Math.max(0, Math.min(100, num(b.battery, 100))), b.electrodeExpiry || null, b.manager || '',
      coord(b.lat, null), coord(b.lng, null), null, now());
  audit(req.user.id, 'aed.create', 'aed', aid, b.placeId, { name: b.name });
  res.status(201).json({ ok: true, data: { id: aid } });
});

router.put('/aeds/:id', authRequired, security.requirePermission('aed.edit'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'AED 不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该设备' });
  const b = req.body || {};
  const nextPlace = b.placeId || a.place_id;
  if (!canPlace(req.user, nextPlace)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权调整到该辖区' });
  db.get().prepare(`UPDATE aeds SET place_id=?, name=?, address=?, hours=?, status=?, battery_pct=?, electrode_expiry=?, manager_name=?, lat=?, lng=?, updated_at=? WHERE id=?`)
    .run(nextPlace, b.name || a.name, b.address === undefined ? a.address : b.address,
      b.hours === undefined ? a.hours : b.hours, b.status || a.status,
      b.battery === undefined ? a.battery_pct : Math.max(0, Math.min(100, num(b.battery, a.battery_pct))),
      b.electrodeExpiry === undefined ? a.electrode_expiry : b.electrodeExpiry,
      b.manager === undefined ? a.manager_name : b.manager,
      b.lat === undefined ? a.lat : coord(b.lat, a.lat), b.lng === undefined ? a.lng : coord(b.lng, a.lng), now(), a.id);
  audit(req.user.id, 'aed.update', 'aed', a.id, nextPlace, {});
  res.json({ ok: true, data: { id: a.id } });
});

router.delete('/aeds/:id', authRequired, security.requirePermission('aed.edit'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'AED 不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该设备' });
  db.get().prepare('DELETE FROM aed_inspections WHERE aed_id = ?').run(a.id);
  db.get().prepare('DELETE FROM aeds WHERE id = ?').run(a.id);
  audit(req.user.id, 'aed.delete', 'aed', a.id, a.place_id, { name: a.name });
  res.json({ ok: true, data: { deleted: true } });
});

router.get('/aeds/:id/inspections', authRequired, security.requirePermission('aed.view'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'AED 不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该设备' });
  const rows = db.get().prepare(`SELECT i.*, u.name AS volunteer_name FROM aed_inspections i
    LEFT JOIN volunteers v ON v.id = i.volunteer_id LEFT JOIN users u ON u.id = v.user_id
    WHERE i.aed_id = ? ORDER BY i.at DESC LIMIT 50`).all(a.id);
  res.json({
    ok: true,
    data: {
      items: rows.map((r) => ({ id: r.id, result: r.result, items: json(r.items_json, []), at: r.at, volunteer: r.volunteer_name || '' }))
    }
  });
});

router.post('/aeds/:id/inspections', authRequired, security.requirePermission('aed.inspect'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'AED 不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权巡检该设备' });
  const b = req.body || {};
  const result = b.result === 'fault' ? 'fault' : 'normal';
  const at = now();
  db.get().prepare('INSERT INTO aed_inspections (id,aed_id,volunteer_id,result,items_json,at) VALUES (?,?,?,?,?,?)')
    .run(id('insp'), a.id, null, result, JSON.stringify(b.items || ['device_present', 'battery_ok', 'electrode_ok', 'access_clear']), at);
  db.get().prepare('UPDATE aeds SET status=?, last_inspection_at=?, updated_at=? WHERE id=?')
    .run(result === 'fault' ? 'fault' : 'normal', at.slice(0, 10), at, a.id);
  if (result === 'fault') {
    notify.notifyPlaceStaff(a.place_id, {
      type: 'aed.fault', level: 'critical', title: 'AED 巡检异常',
      body: a.name + ' 巡检发现故障，请立即安排维护。', entityType: 'aed', entityId: a.id
    }, ['aed.edit', 'aed.view']);
  }
  audit(req.user.id, 'aed.inspect', 'aed', a.id, a.place_id, { result });
  res.status(201).json({ ok: true, data: { aedId: a.id, result, lastInspectionAt: at.slice(0, 10) } });
});

/* ---------------- 任务 ---------------- */
router.get('/tasks', authRequired, security.requirePermission('task.view'), (req, res) => {
  let rows = db.get().prepare('SELECT * FROM tasks ORDER BY scheduled_start DESC').all().filter((t) => canPlace(req.user, t.place_id));
  if (req.query.placeId) rows = rows.filter((t) => t.place_id === req.query.placeId);
  if (req.query.status) rows = rows.filter((t) => t.status === req.query.status);
  res.json({ ok: true, data: { items: rows.map(taskView) } });
});

router.post('/tasks', authRequired, security.requirePermission('task.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.placeId || !db.get().prepare('SELECT id FROM places WHERE id = ?').get(b.placeId)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请选择有效辖区' });
  }
  if (!canPlace(req.user, b.placeId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区创建任务' });
  if (!b.title) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写任务标题' });
  const tid = id('task');
  db.get().prepare(`INSERT INTO tasks (id,place_id,title,description,scheduled_start,scheduled_end,need_count,hours,status)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(tid, b.placeId, b.title, b.description || '', b.start || null, b.end || null,
      Math.max(1, num(b.needCount, 1)), Math.max(0, num(b.hours, 0)), b.status || 'open');
  audit(req.user.id, 'task.create', 'task', tid, b.placeId, { title: b.title });
  res.status(201).json({ ok: true, data: { id: tid } });
});

router.put('/tasks/:id', authRequired, security.requirePermission('task.manage'), (req, res) => {
  const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!t) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '任务不存在' });
  if (!canPlace(req.user, t.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该任务' });
  const b = req.body || {};
  db.get().prepare(`UPDATE tasks SET title=?, description=?, scheduled_start=?, scheduled_end=?, need_count=?, hours=?, status=? WHERE id=?`)
    .run(b.title || t.title, b.description === undefined ? t.description : b.description,
      b.start === undefined ? t.scheduled_start : b.start, b.end === undefined ? t.scheduled_end : b.end,
      b.needCount === undefined ? t.need_count : Math.max(1, num(b.needCount, t.need_count)),
      b.hours === undefined ? t.hours : Math.max(0, num(b.hours, t.hours)),
      b.status || t.status, t.id);
  audit(req.user.id, 'task.update', 'task', t.id, t.place_id, {});
  res.json({ ok: true, data: { id: t.id } });
});

router.delete('/tasks/:id', authRequired, security.requirePermission('task.manage'), (req, res) => {
  const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!t) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '任务不存在' });
  if (!canPlace(req.user, t.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该任务' });
  const active = db.get().prepare("SELECT COUNT(*) AS n FROM task_assignments WHERE task_id = ? AND status IN ('accepted','checked_in')").get(t.id);
  if (Number(active.n) > 0) return res.status(409).json({ ok: false, code: 'TASK_IN_PROGRESS', message: '任务有人接单进行中，不能删除' });
  db.get().prepare('DELETE FROM task_assignments WHERE task_id = ?').run(t.id);
  db.get().prepare('DELETE FROM tasks WHERE id = ?').run(t.id);
  audit(req.user.id, 'task.delete', 'task', t.id, t.place_id, { title: t.title });
  res.json({ ok: true, data: { deleted: true } });
});

router.get('/tasks/:id/assignments', authRequired, security.requirePermission('task.view'), (req, res) => {
  const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!t) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '任务不存在' });
  if (!canPlace(req.user, t.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该任务' });
  const rows = db.get().prepare(`SELECT a.*, u.name, u.phone FROM task_assignments a
    JOIN volunteers v ON v.id = a.volunteer_id JOIN users u ON u.id = v.user_id
    WHERE a.task_id = ? ORDER BY a.accepted_at DESC`).all(t.id);
  res.json({
    ok: true,
    data: {
      items: rows.map((r) => ({
        id: r.id, volunteerId: r.volunteer_id, name: r.name, phone: r.phone, status: r.status,
        acceptedAt: r.accepted_at, checkinAt: r.checkin_at, completedAt: r.completed_at,
        hours: r.hours_actual, note: r.note
      }))
    }
  });
});

/* ---------------- 志愿者 ---------------- */
router.get('/volunteers', authRequired, security.requirePermission('volunteer.view'), (req, res) => {
  let rows = db.get().prepare(`SELECT v.*, u.name, u.phone, u.email FROM volunteers v JOIN users u ON u.id = v.user_id
    ORDER BY v.pending DESC, v.place_id, v.hours_total DESC`).all().filter((v) => canPlace(req.user, v.place_id));
  if (req.query.placeId) rows = rows.filter((v) => v.place_id === req.query.placeId);
  if (req.query.pending === '1') rows = rows.filter((v) => v.pending);
  if (req.query.status) rows = rows.filter((v) => v.status === req.query.status);
  res.json({
    ok: true,
    data: {
      items: rows.map((v) => ({
        id: v.id, userId: v.user_id, name: v.name, phone: v.phone, email: v.email,
        placeId: v.place_id, place: placeName(v.place_id), level: v.level,
        certs: json(v.certs_json, []), status: v.status, duty: !!v.duty, pending: !!v.pending,
        hours: v.hours_total, verifiedAt: v.verified_at
      }))
    }
  });
});

router.post('/volunteers/:id/verify', authRequired, security.requirePermission('volunteer.verify'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM volunteers WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '志愿者不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权审核该辖区志愿者' });
  const decision = (req.body || {}).decision === 'rejected' ? 'rejected' : 'approved';
  if (decision === 'rejected') {
    db.get().prepare('UPDATE volunteers SET pending = 0, status = ?, verified_by = ?, verified_at = ? WHERE id = ?')
      .run('rejected', req.user.id, now(), v.id);
  } else {
    db.get().prepare('UPDATE volunteers SET pending = 0, status = ?, certs_json = ?, verified_by = ?, verified_at = ? WHERE id = ?')
      .run('offline', JSON.stringify((req.body || {}).certs || ['红十字救护员证']), req.user.id, now(), v.id);
  }
  notify.notifyUsers([v.user_id], {
    type: 'volunteer.verified', level: decision === 'approved' ? 'success' : 'warning',
    title: decision === 'approved' ? '志愿者资质已通过' : '志愿者申请未通过',
    body: decision === 'approved' ? '你已通过资质审核，可开启值守并接受任务。' : '你的志愿者申请未通过，请联系属地管理员。',
    entityType: 'volunteer', entityId: v.id, placeId: v.place_id
  });
  audit(req.user.id, 'volunteer.verify', 'volunteer', v.id, v.place_id, { decision });
  res.json({ ok: true, data: { id: v.id, pending: false, status: decision === 'rejected' ? 'rejected' : 'offline' } });
});

router.put('/volunteers/:id', authRequired, security.requirePermission('volunteer.edit'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM volunteers WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '志愿者不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该志愿者' });
  const b = req.body || {};
  db.get().prepare(`UPDATE volunteers SET level=?, certs_json=?, status=?, pending=?, duty=? WHERE id=?`)
    .run(b.level || v.level, JSON.stringify(b.certs === undefined ? json(v.certs_json, []) : b.certs),
      b.status || v.status,
      b.pending === undefined ? v.pending : (b.pending ? 1 : 0),
      b.duty === undefined ? v.duty : (b.duty ? 1 : 0), v.id);
  audit(req.user.id, 'volunteer.update', 'volunteer', v.id, v.place_id, {});
  res.json({ ok: true, data: { id: v.id } });
});

module.exports = { router, vehicleView, aedView, taskView };
