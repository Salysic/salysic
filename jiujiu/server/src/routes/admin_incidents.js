'use strict';
/* 管理后台：急救事件调度 */
const express = require('express');
const db = require('../db');
const security = require('../security');
const notify = require('../notify');
const { authRequired, canPlace, audit, now, id } = require('../middleware/auth');
const { incidentView, dispatchIncident, addEvent } = require('./incidents');
const alerts = require('../alerts');
const events = require('../events');

const router = express.Router();
const ACTIVE = ['created', 'dispatched', 'enroute', 'arrived'];

function reporterView(incident) {
  const u = db.get().prepare('SELECT id,name,phone,email FROM users WHERE id = ?').get(incident.reporter_id);
  return u ? { id: u.id, name: u.name, phone: u.phone, email: u.email } : null;
}

function releaseVehicle(incidentId) {
  const dispatch = db.get().prepare('SELECT * FROM dispatches WHERE incident_id = ? ORDER BY created_at DESC LIMIT 1').get(incidentId);
  if (dispatch && dispatch.vehicle_id) {
    db.get().prepare("UPDATE vehicles SET status='patrol', eta_minutes=NULL, updated_at=? WHERE id=?").run(now(), dispatch.vehicle_id);
  }
}

router.get('/incidents', authRequired, security.requirePermission('incident.view'), (req, res) => {
  const q = String(req.query.q || '').trim();
  let rows = db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC').all().filter((r) => canPlace(req.user, r.place_id));
  if (req.query.status) rows = rows.filter((r) => r.status === req.query.status);
  if (req.query.placeId) rows = rows.filter((r) => r.place_id === req.query.placeId);
  if (req.query.from) rows = rows.filter((r) => r.created_at.slice(0, 10) >= req.query.from);
  if (req.query.to) rows = rows.filter((r) => r.created_at.slice(0, 10) <= req.query.to);
  if (q) rows = rows.filter((r) => [r.public_no, r.contact_name, r.contact_phone].some((v) => v && String(v).includes(q)));
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(req.query.pageSize) || 20));
  const total = rows.length;
  const items = rows.slice((page - 1) * pageSize, page * pageSize).map((r) => {
    const view = incidentView(r);
    return {
      id: view.id, publicNo: view.publicNo, source: view.source, placeId: view.placeId, place: view.place,
      status: view.status, symptoms: view.symptoms, contact: view.contact,
      createdAt: view.createdAt, dispatchedAt: view.dispatchedAt, arrivedAt: view.arrivedAt, closedAt: view.closedAt,
      dispatch: view.dispatch
    };
  });
  const counts = ACTIVE.reduce((acc, s) => Object.assign(acc, { [s]: 0 }), {});
  rows.forEach((r) => { if (counts[r.status] !== undefined) counts[r.status] += 1; });
  res.json({ ok: true, data: { items, total, page, pageSize, counts } });
});

router.get('/incidents/:id', authRequired, security.requirePermission('incident.view'), (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (!canPlace(req.user, row.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该事件' });
  const view = incidentView(row);
  const vehicles = db.get().prepare("SELECT * FROM vehicles WHERE place_id = ? AND status IN ('patrol','idle') AND battery > 40").all(row.place_id)
    .map((v) => ({ id: v.id, name: v.name, battery: v.battery, status: v.status, distanceKm: null }));
  const volunteers = db.get().prepare(`SELECT v.id, v.level, v.hours_total, u.name FROM volunteers v JOIN users u ON u.id = v.user_id
    WHERE v.place_id = ? AND v.duty = 1 AND v.pending = 0 AND v.status = 'online'`).all(row.place_id)
    .map((v) => ({ id: v.id, name: v.name, level: v.level, hours: v.hours_total }));
  res.json({
    ok: true,
    data: {
      ...view,
      reporter: reporterView(row),
      durationMinutes: view.createdAt && view.closedAt ? Math.round((new Date(view.closedAt) - new Date(view.createdAt)) / 60000) : null,
      options: { vehicles, volunteers }
    }
  });
});

router.post('/incidents/:id/dispatch', authRequired, security.requirePermission('incident.dispatch'), (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (!canPlace(req.user, row.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权调度该事件' });
  if (!['created', 'dispatched'].includes(row.status)) {
    return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '当前状态不可派车' });
  }
  const b = req.body || {};
  const result = dispatchIncident(row, req.user.id, b.vehicleId || null);
  if (result.error) return res.status(result.error.status).json({ ok: false, code: result.error.code, message: result.error.message });
  alerts.markHandled(row.id);
  if (b.volunteerId) {
    const vol = db.get().prepare('SELECT * FROM volunteers WHERE id = ? AND place_id = ?').get(b.volunteerId, row.place_id);
    if (vol) {
      db.get().prepare('UPDATE dispatches SET volunteer_id = ? WHERE id = ?').run(vol.id, result.dispatchId);
      const vu = db.get().prepare('SELECT user_id FROM volunteers WHERE id = ?').get(vol.id);
      if (vu) {
        notify.notifyUsers([vu.user_id], {
          type: 'dispatch.assigned', level: 'critical', title: '新的急救任务',
          body: '请立即前往 ' + viewPlace(row.place_id) + ' 协助处置事件 ' + row.public_no,
          entityType: 'incident', entityId: row.id, placeId: row.place_id
        });
      }
    }
  }
  notify.notifyUsers([row.reporter_id], {
    type: 'incident.dispatched', level: 'info', title: '急救车已派出',
    body: result.vehicle.name + ' 正在赶来，预计 ' + result.eta + ' 分钟到达。',
    entityType: 'incident', entityId: row.id, placeId: row.place_id
  });
  audit(req.user.id, 'incident.dispatch', 'incident', row.id, row.place_id, { vehicle: result.vehicle.id, eta: result.eta });
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(row.id)) });
});

router.post('/incidents/:id/note', authRequired, security.requirePermission('incident.view'), (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (!canPlace(req.user, row.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该事件' });
  const note = String((req.body || {}).note || '').trim();
  if (!note) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写备注内容' });
  addEvent(row.id, 'note', req.user.id, { note, actor: req.user.name });
  audit(req.user.id, 'incident.note', 'incident', row.id, row.place_id, { note });
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(row.id)) });
});

router.post('/incidents/:id/close', authRequired, security.requirePermission('incident.close'), (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (!canPlace(req.user, row.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该事件' });
  if (!['arrived', 'dispatched', 'enroute'].includes(row.status)) {
    return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '当前状态不可结案' });
  }
  db.get().prepare("UPDATE incidents SET status='closed', closed_at=?, version=version+1 WHERE id=?").run(now(), row.id);
  releaseVehicle(row.id);
  addEvent(row.id, 'closed', req.user.id, { note: (req.body || {}).note || '' });
  notify.notifyUsers([row.reporter_id], {
    type: 'incident.closed', level: 'success', title: '急救事件已结案',
    body: '事件 ' + row.public_no + ' 已处置完成，感谢你的配合。',
    entityType: 'incident', entityId: row.id, placeId: row.place_id
  });
  events.publish('incident.updated', row.place_id, { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
  audit(req.user.id, 'incident.close', 'incident', row.id, row.place_id, {});
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
});

router.post('/incidents/:id/cancel', authRequired, security.requirePermission('incident.close'), (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (!canPlace(req.user, row.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该事件' });
  if (['closed', 'cancelled'].includes(row.status)) return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '事件已结束' });
  const reason = String((req.body || {}).reason || '').trim() || '调度取消';
  db.get().prepare("UPDATE incidents SET status='cancelled', cancel_reason=?, closed_at=?, version=version+1 WHERE id=?").run(reason, now(), row.id);
  releaseVehicle(row.id);
  addEvent(row.id, 'cancelled', req.user.id, { reason });
  notify.notifyUsers([row.reporter_id], {
    type: 'incident.cancelled', level: 'warning', title: '急救事件已取消',
    body: '事件 ' + row.public_no + ' 已取消：' + reason,
    entityType: 'incident', entityId: row.id, placeId: row.place_id
  });
  events.publish('incident.updated', row.place_id, { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
  audit(req.user.id, 'incident.cancel', 'incident', row.id, row.place_id, { reason });
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
});

function viewPlace(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}

module.exports = router;
