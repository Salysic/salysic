'use strict';
const express = require('express');
const db = require('../db');
const { authRequired, requireRole, canPlace, audit, id, now } = require('../middleware/auth');
const events = require('../events');

const router = express.Router();

function placeName(id) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(id);
  return p ? p.name : '';
}

function myVolunteer(userId) {
  return db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(userId);
}

/* ---------------- 辖区（App 选择器用） ---------------- */
router.get('/places', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM places ORDER BY level ASC, name ASC').all()
    .filter((p) => canPlace(req.user, p.id));
  res.json({
    ok: true,
    data: {
      items: rows.map((p) => ({
        id: p.id, parentId: p.parent_id, name: p.name, type: p.type, level: p.level,
        center: { lat: p.center_lat, lng: p.center_lng }
      }))
    }
  });
});

/* ---------------- 车辆 ---------------- */
router.get('/vehicles', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM vehicles ORDER BY place_id, name').all()
    .filter((v) => canPlace(req.user, v.place_id));
  res.json({
    ok: true,
    data: {
      items: rows.map((v) => ({
        id: v.id, name: v.name, placeId: v.place_id, place: placeName(v.place_id),
        model: v.model, status: v.status, battery: v.battery,
        location: { lat: v.lat, lng: v.lng }, range: v.range_km, zone: v.zone,
        supplies: JSON.parse(v.supplies_json), etaMinutes: v.eta_minutes,
        updatedAt: v.updated_at
      }))
    }
  });
});

router.post('/vehicles/:id/commands', authRequired, requireRole('platform_admin', 'region_admin', 'org_admin', 'dispatcher'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '车辆不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该车辆' });
  const command = (req.body || {}).command;
  if (!['dispatch', 'recall', 'charge'].includes(command)) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '不支持的命令' });
  if (command === 'dispatch') {
    if (v.battery <= 40) return res.status(409).json({ ok: false, code: 'VEHICLE_LOW_BATTERY', message: '车辆电量低于 40%，不能派车' });
    db.get().prepare("UPDATE vehicles SET status='dispatching', updated_at=? WHERE id=?").run(now(), v.id);
  } else if (command === 'charge') {
    db.get().prepare("UPDATE vehicles SET status='charging', updated_at=? WHERE id=?").run(now(), v.id);
  } else {
    db.get().prepare("UPDATE vehicles SET status='patrol', eta_minutes=NULL, updated_at=? WHERE id=?").run(now(), v.id);
  }
  db.get().prepare('INSERT INTO vehicle_commands (id,vehicle_id,command,status,actor_id,created_at) VALUES (?,?,?,?,?,?)')
    .run(id('cmd'), v.id, command, 'accepted', req.user.id, now());
  audit(req.user.id, 'vehicle.command', 'vehicle', v.id, v.place_id, { command });
  events.publish('vehicle.updated', v.place_id, { vehicleId: v.id, status: command });
  res.json({ ok: true, data: { vehicleId: v.id, command, status: command === 'dispatch' ? 'dispatching' : command === 'charge' ? 'charging' : 'patrol' } });
});

/* ---------------- 志愿者 ---------------- */
router.get('/volunteers/me', authRequired, (req, res) => {
  const v = myVolunteer(req.user.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '当前账号不是志愿者' });
  const tasks = db.get().prepare(`SELECT t.*, a.id AS assignment_id, a.status AS assignment_status, a.checkin_at, a.completed_at
    FROM tasks t LEFT JOIN task_assignments a ON a.task_id = t.id AND a.volunteer_id = ?
    WHERE t.place_id = ? ORDER BY t.scheduled_start ASC`).all(v.id, v.place_id);
  res.json({
    ok: true,
    data: {
      id: v.id, placeId: v.place_id, place: placeName(v.place_id), level: v.level,
      certs: JSON.parse(v.certs_json), status: v.status, duty: !!v.duty,
      pending: !!v.pending, hours: v.hours_total,
      tasks: tasks.map((t) => ({
        id: t.id, title: t.title, description: t.description, place: placeName(t.place_id),
        start: t.scheduled_start, end: t.scheduled_end, needCount: t.need_count, hours: t.hours,
        status: t.assignment_status || 'open', assignmentId: t.assignment_id,
        taskStatus: t.status, checkinAt: t.checkin_at, completedAt: t.completed_at
      }))
    }
  });
});

router.post('/volunteers/me/duty', authRequired, (req, res) => {
  const v = myVolunteer(req.user.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '当前账号不是志愿者' });
  if (v.pending) return res.status(409).json({ ok: false, code: 'PENDING_VERIFY', message: '志愿者资质待审核，暂不能值守' });
  const b = req.body || {};
  const duty = b.duty ? 1 : 0;
  const lat = Number.isFinite(Number(b.lat)) && b.lat !== null && b.lat !== '' ? Number(b.lat) : null;
  const lng = Number.isFinite(Number(b.lng)) && b.lng !== null && b.lng !== '' ? Number(b.lng) : null;
  if (duty && lat !== null && lng !== null) {
    db.get().prepare('UPDATE volunteers SET duty = ?, status = ?, lat = ?, lng = ?, location_at = ? WHERE id = ?')
      .run(1, 'online', lat, lng, now(), v.id);
  } else {
    db.get().prepare('UPDATE volunteers SET duty = ?, status = ? WHERE id = ?').run(duty, duty ? 'online' : 'offline', v.id);
  }
  audit(req.user.id, 'volunteer.duty', 'volunteer', v.id, v.place_id, { duty, lat, lng });
  res.json({ ok: true, data: { duty: !!duty, lat, lng } });
});

/* 值守期间上报实时位置，用于 500 米 / 2000 米分级呼救通知 */
router.post('/volunteers/me/location', authRequired, (req, res) => {
  const v = myVolunteer(req.user.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '当前账号不是志愿者' });
  const b = req.body || {};
  const lat = Number(b.lat);
  const lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '坐标无效' });
  }
  db.get().prepare('UPDATE volunteers SET lat = ?, lng = ?, location_at = ? WHERE id = ?').run(lat, lng, now(), v.id);
  res.json({ ok: true, data: { lat, lng, at: now() } });
});

router.get('/volunteers', authRequired, requireRole('platform_admin', 'region_admin', 'org_admin', 'dispatcher'), (req, res) => {
  const rows = db.get().prepare(`SELECT v.*, u.name, u.phone FROM volunteers v JOIN users u ON u.id = v.user_id ORDER BY v.place_id, v.hours_total DESC`).all()
    .filter((v) => canPlace(req.user, v.place_id));
  res.json({
    ok: true,
    data: {
      items: rows.map((v) => ({
        id: v.id, name: v.name, phone: v.phone, placeId: v.place_id, place: placeName(v.place_id),
        level: v.level, certs: JSON.parse(v.certs_json), status: v.status,
        duty: !!v.duty, pending: !!v.pending, hours: v.hours_total
      }))
    }
  });
});

router.post('/volunteers/:id/verify', authRequired, requireRole('platform_admin', 'region_admin', 'org_admin'), (req, res) => {
  const v = db.get().prepare('SELECT * FROM volunteers WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '志愿者不存在' });
  if (!canPlace(req.user, v.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权审核该辖区志愿者' });
  const decision = (req.body || {}).decision;
  if (decision === 'rejected') {
    db.get().prepare('UPDATE volunteers SET pending = 0, status = ? WHERE id = ?').run('rejected', v.id);
  } else {
    db.get().prepare('UPDATE volunteers SET pending = 0, status = ?, certs_json = ?, verified_by = ?, verified_at = ? WHERE id = ?')
      .run('offline', JSON.stringify((req.body || {}).certs || ['红十字救护员证']), req.user.id, now(), v.id);
  }
  audit(req.user.id, 'volunteer.verify', 'volunteer', v.id, v.place_id, { decision });
  res.json({ ok: true, data: { id: v.id, pending: false, status: decision === 'rejected' ? 'rejected' : 'offline' } });
});

router.post('/volunteers/apply', authRequired, (req, res) => {
  const exists = myVolunteer(req.user.id);
  if (exists) return res.status(409).json({ ok: false, code: 'ALREADY_APPLIED', message: '已提交过志愿者申请' });
  const placeId = (req.body || {}).placeId || (req.user.roles[0] && req.user.roles[0].place_id) || 'p-ty';
  const vid = id('vol');
  db.get().prepare('INSERT INTO volunteers (id,user_id,place_id,level,certs_json,status,duty,pending,hours_total) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(vid, req.user.id, placeId, '一星志愿者', JSON.stringify(['待审核']), 'offline', 0, 1, 0);
  db.get().prepare('INSERT OR IGNORE INTO user_roles (user_id,role,place_id) VALUES (?,?,?)').run(req.user.id, 'volunteer', placeId);
  audit(req.user.id, 'volunteer.apply', 'volunteer', vid, placeId, {});
  res.status(201).json({ ok: true, data: { id: vid, pending: true } });
});

/* ---------------- 任务 ---------------- */
router.get('/tasks', authRequired, (req, res) => {
  const vol = myVolunteer(req.user.id);
  const rows = db.get().prepare('SELECT * FROM tasks ORDER BY scheduled_start ASC').all()
    .filter((t) => canPlace(req.user, t.place_id) || (vol && vol.place_id === t.place_id));
  res.json({
    ok: true,
    data: {
      items: rows.map((t) => {
        const a = vol ? db.get().prepare('SELECT * FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(t.id, vol.id) : null;
        return {
          id: t.id, title: t.title, description: t.description, placeId: t.place_id, place: placeName(t.place_id),
          start: t.scheduled_start, end: t.scheduled_end, needCount: t.need_count, hours: t.hours,
          status: a ? a.status : t.status, mine: !!a, assignmentId: a ? a.id : null
        };
      })
    }
  });
});

router.post('/tasks/:id/accept', authRequired, (req, res) => {
  const v = myVolunteer(req.user.id);
  if (!v) return res.status(403).json({ ok: false, code: 'NOT_VOLUNTEER', message: '请先成为志愿者' });
  if (v.pending) return res.status(409).json({ ok: false, code: 'PENDING_VERIFY', message: '资质待审核，暂不能接单' });
  if (!v.duty) return res.status(409).json({ ok: false, code: 'NOT_ON_DUTY', message: '请先开启值守' });
  const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!t) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '任务不存在' });
  if (t.status !== 'open') return res.status(409).json({ ok: false, code: 'CONFLICT_TASK_STATE', message: '任务已结束或已满员' });
  const exist = db.get().prepare('SELECT * FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(t.id, v.id);
  if (exist) return res.status(409).json({ ok: false, code: 'CONFLICT_TASK_STATE', message: '已接过该任务' });
  const aid = id('ta');
  db.get().prepare('INSERT INTO task_assignments (id,task_id,volunteer_id,status,accepted_at) VALUES (?,?,?,?,?)').run(aid, t.id, v.id, 'accepted', now());
  events.publish('task.updated', t.place_id, { taskId: t.id, volunteerId: v.id, status: 'accepted' });
  audit(req.user.id, 'task.accept', 'task', t.id, t.place_id, {});
  res.status(201).json({ ok: true, data: { assignmentId: aid, status: 'accepted' } });
});

router.post('/tasks/:id/checkin', authRequired, (req, res) => {
  const v = myVolunteer(req.user.id);
  if (!v) return res.status(403).json({ ok: false, code: 'NOT_VOLUNTEER', message: '请先成为志愿者' });
  const a = db.get().prepare('SELECT * FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(req.params.id, v.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '尚未接单' });
  if (a.status !== 'accepted') return res.status(409).json({ ok: false, code: 'CONFLICT_TASK_STATE', message: '当前状态不可签到' });
  db.get().prepare('UPDATE task_assignments SET status=?, checkin_at=?, checkin_lat=?, checkin_lng=? WHERE id=?')
    .run('checked_in', now(), (req.body || {}).lat || null, (req.body || {}).lng || null, a.id);
  audit(req.user.id, 'task.checkin', 'task', req.params.id, v.place_id, {});
  res.json({ ok: true, data: { status: 'checked_in', checkinAt: now() } });
});

router.post('/tasks/:id/complete', authRequired, (req, res) => {
  const v = myVolunteer(req.user.id);
  if (!v) return res.status(403).json({ ok: false, code: 'NOT_VOLUNTEER', message: '请先成为志愿者' });
  const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  const a = db.get().prepare('SELECT * FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(req.params.id, v.id);
  if (!t || !a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '任务或接单记录不存在' });
  if (a.status !== 'checked_in') return res.status(409).json({ ok: false, code: 'CONFLICT_TASK_STATE', message: '请先到场签到' });
  const actual = Number((req.body || {}).hours) > 0 ? Number(req.body.hours) : t.hours;
  db.get().prepare('UPDATE task_assignments SET status=?, completed_at=?, hours_actual=?, note=? WHERE id=?')
    .run('completed', now(), actual, (req.body || {}).note || '', a.id);
  db.get().prepare('UPDATE volunteers SET hours_total = hours_total + ? WHERE id = ?').run(actual, v.id);
  const doneCount = db.get().prepare("SELECT COUNT(*) AS n FROM task_assignments WHERE task_id = ? AND status = 'completed'").get(t.id).n;
  if (doneCount >= t.need_count) db.get().prepare("UPDATE tasks SET status='completed' WHERE id = ?").run(t.id);
  events.publish('task.updated', t.place_id, { taskId: t.id, volunteerId: v.id, status: 'completed' });
  audit(req.user.id, 'task.complete', 'task', t.id, t.place_id, { hours: actual });
  res.json({ ok: true, data: { status: 'completed', hours: actual, totalHours: v.hours_total + actual } });
});

/* ---------------- AED ---------------- */
router.get('/aeds', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM aeds ORDER BY place_id, name').all().filter((a) => canPlace(req.user, a.place_id));
  res.json({
    ok: true,
    data: {
      items: rows.map((a) => ({
        id: a.id, name: a.name, placeId: a.place_id, place: placeName(a.place_id),
        address: a.address, hours: a.hours, status: a.status, battery: a.battery_pct,
        electrodeExpiry: a.electrode_expiry, manager: a.manager_name,
        location: { lat: a.lat, lng: a.lng }, lastInspectionAt: a.last_inspection_at
      }))
    }
  });
});

router.get('/aeds/:id', authRequired, (req, res) => {
  const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'AED 不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该设备' });
  const inspections = db.get().prepare('SELECT * FROM aed_inspections WHERE aed_id = ? ORDER BY at DESC LIMIT 10').all(a.id);
  res.json({
    ok: true,
    data: {
      id: a.id, name: a.name, placeId: a.place_id, place: placeName(a.place_id), address: a.address,
      hours: a.hours, status: a.status, battery: a.battery_pct, electrodeExpiry: a.electrode_expiry,
      manager: a.manager_name, location: { lat: a.lat, lng: a.lng }, lastInspectionAt: a.last_inspection_at,
      inspections: inspections.map((i) => ({ id: i.id, result: i.result, items: JSON.parse(i.items_json), at: i.at }))
    }
  });
});

router.post('/aeds/:id/inspections', authRequired, (req, res) => {
  const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'AED 不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权巡检该设备' });
  const v = myVolunteer(req.user.id);
  const result = (req.body || {}).result === 'fault' ? 'fault' : 'normal';
  db.get().prepare('INSERT INTO aed_inspections (id,aed_id,volunteer_id,result,items_json,at) VALUES (?,?,?,?,?,?)')
    .run(id('insp'), a.id, v ? v.id : null, result, JSON.stringify((req.body || {}).items || ['device_present', 'battery_ok', 'electrode_ok', 'access_clear']), now());
  db.get().prepare('UPDATE aeds SET status=?, last_inspection_at=?, updated_at=? WHERE id=?')
    .run(result === 'fault' ? 'fault' : 'normal', now().slice(0, 10), now(), a.id);
  events.publish('aed.updated', a.place_id, { aedId: a.id, status: result });
  audit(req.user.id, 'aed.inspect', 'aed', a.id, a.place_id, { result });
  res.status(201).json({ ok: true, data: { aedId: a.id, result, lastInspectionAt: now().slice(0, 10) } });
});

/* ---------------- 课程 ---------------- */
router.get('/courses', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM courses').all();
  const progress = db.get().prepare('SELECT * FROM course_progress WHERE user_id = ?').all(req.user.id);
  const map = new Map(progress.map((p) => [p.course_id, p.progress]));
  res.json({ ok: true, data: { items: rows.map((c) => ({ id: c.id, title: c.title, category: c.category, minutes: c.minutes, steps: JSON.parse(c.steps_json), progress: map.get(c.id) || 0 })) } });
});

router.put('/courses/:id/progress', authRequired, (req, res) => {
  const c = db.get().prepare('SELECT id FROM courses WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '课程不存在' });
  const progress = Math.max(0, Math.min(100, Number((req.body || {}).progress) || 0));
  db.get().prepare('INSERT INTO course_progress (user_id,course_id,progress,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id,course_id) DO UPDATE SET progress=excluded.progress, updated_at=excluded.updated_at')
    .run(req.user.id, c.id, progress, now());
  res.json({ ok: true, data: { courseId: c.id, progress } });
});

/* ---------------- 可穿戴设备（硬件接口预留） ---------------- */
router.post('/device/alerts', authRequired, (req, res) => {
  const b = req.body || {};
  const alertId = id('dev');
  db.get().prepare('INSERT INTO device_alerts (id,user_id,type,hr,status,created_at) VALUES (?,?,?,?,?,?)')
    .run(alertId, req.user.id, b.type || 'heart_rate', b.hr || null, 'simulated', now());
  res.status(201).json({ ok: true, data: { id: alertId, simulated: true } });
});

module.exports = router;
