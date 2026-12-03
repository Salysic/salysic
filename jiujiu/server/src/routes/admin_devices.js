'use strict';
/* 管理后台：智能设备中心（可穿戴 / AED 物联网 / 车载终端）。 */
const express = require('express');
const db = require('../db');
const security = require('../security');
const { authRequired, canPlace, audit, id, now } = require('../middleware/auth');
const devicesRoute = require('./devices');

const router = express.Router();
const TYPES = ['wearable', 'aed', 'vehicle', 'gateway'];
const STATUSES = ['online', 'offline', 'alarm', 'maintenance'];

function placeName(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}
function ownerName(userId) {
  if (!userId) return '';
  const u = db.get().prepare('SELECT name FROM users WHERE id = ?').get(userId);
  return u ? u.name : '';
}
function num(v, min, max) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null;
}

router.get('/devices', authRequired, security.requirePermission('device.view'), (req, res) => {
  const { placeId, type, status, q } = req.query;
  let rows = db.get().prepare('SELECT * FROM devices ORDER BY created_at DESC').all().filter((d) => canPlace(req.user, d.place_id));
  if (placeId) rows = rows.filter((d) => d.place_id === placeId);
  if (type) rows = rows.filter((d) => d.type === type);
  if (status) rows = rows.filter((d) => d.status === status);
  if (q) {
    const key = String(q).toLowerCase();
    rows = rows.filter((d) => [d.name, d.model, d.serial_no, d.id].some((v) => v && String(v).toLowerCase().includes(key)));
  }
  res.json({
    ok: true,
    data: {
      items: rows.map((d) => Object.assign(devicesRoute.deviceView(d, false), {
        ownerName: ownerName(d.owner_user_id),
        lastEvent: devicesRoute.lastEvent(d.id)
      })),
      types: devicesRoute.TYPE_LABEL,
      statuses: devicesRoute.STATUS_LABEL
    }
  });
});

router.get('/devices/:id', authRequired, security.requirePermission('device.view'), (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canPlace(req.user, d.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该设备' });
  let linked = null;
  if (d.ref_id && d.type === 'aed') {
    const a = db.get().prepare('SELECT id,name,status,battery_pct,last_inspection_at FROM aeds WHERE id = ?').get(d.ref_id);
    if (a) linked = { kind: 'aed', id: a.id, name: a.name, status: a.status, battery: a.battery_pct, lastInspectionAt: a.last_inspection_at };
  }
  if (d.ref_id && d.type === 'vehicle') {
    const v = db.get().prepare('SELECT id,name,status,battery,updated_at FROM vehicles WHERE id = ?').get(d.ref_id);
    if (v) linked = { kind: 'vehicle', id: v.id, name: v.name, status: v.status, battery: v.battery, updatedAt: v.updated_at };
  }
  res.json({
    ok: true,
    data: {
      device: Object.assign(devicesRoute.deviceView(d, true), { ownerName: ownerName(d.owner_user_id), place: placeName(d.place_id) }),
      telemetry: devicesRoute.latestTelemetry(d.id, 30),
      events: devicesRoute.eventsOf(d.id, 30),
      linked
    }
  });
});

router.post('/devices', authRequired, security.requirePermission('device.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.placeId || !db.get().prepare('SELECT id FROM places WHERE id = ?').get(b.placeId)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请选择有效辖区' });
  }
  if (!canPlace(req.user, b.placeId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区新增设备' });
  if (!b.name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写设备名称' });
  const type = TYPES.includes(b.type) ? b.type : 'wearable';
  const status = STATUSES.includes(b.status) ? b.status : 'offline';
  const did = id('dev');
  const ts = now();
  db.get().prepare(`INSERT INTO devices (id,place_id,type,name,model,serial_no,status,battery,owner_user_id,bind_code,ingest_token,ref_id,meta_json,last_seen_at,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(did, b.placeId, type, b.name, b.model || '', b.serialNo || '', status, num(b.battery, 0, 100),
      b.ownerUserId || null, devicesRoute.makeBindCode(), devicesRoute.makeToken(), b.refId || null,
      JSON.stringify(b.meta || {}), null, ts, ts);
  audit(req.user.id, 'device.create', 'device', did, b.placeId, { name: b.name, type });
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(did);
  res.status(201).json({ ok: true, data: { device: devicesRoute.deviceView(d, true) } });
});

router.put('/devices/:id', authRequired, security.requirePermission('device.manage'), (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canPlace(req.user, d.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权修改该设备' });
  const b = req.body || {};
  const placeId = b.placeId || d.place_id;
  if (!canPlace(req.user, placeId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权迁移到该辖区' });
  const type = TYPES.includes(b.type) ? b.type : d.type;
  const status = STATUSES.includes(b.status) ? b.status : d.status;
  db.get().prepare(`UPDATE devices SET place_id=?, type=?, name=?, model=?, serial_no=?, status=?, battery=?, owner_user_id=?, ref_id=?, meta_json=?, updated_at=? WHERE id=?`)
    .run(placeId, type, b.name || d.name, b.model == null ? d.model : b.model, b.serialNo == null ? d.serial_no : b.serialNo,
      status, b.battery == null ? d.battery : num(b.battery, 0, 100),
      b.ownerUserId === undefined ? d.owner_user_id : (b.ownerUserId || null),
      b.refId === undefined ? d.ref_id : (b.refId || null),
      b.meta === undefined ? d.meta_json : JSON.stringify(b.meta || {}), now(), d.id);
  audit(req.user.id, 'device.update', 'device', d.id, placeId, { name: b.name || d.name });
  const updated = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(d.id);
  res.json({ ok: true, data: { device: devicesRoute.deviceView(updated, true) } });
});

router.delete('/devices/:id', authRequired, security.requirePermission('device.manage'), (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canPlace(req.user, d.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该设备' });
  db.get().prepare('DELETE FROM devices WHERE id = ?').run(d.id);
  db.get().prepare('DELETE FROM device_telemetry WHERE device_id = ?').run(d.id);
  db.get().prepare('DELETE FROM device_events WHERE device_id = ?').run(d.id);
  audit(req.user.id, 'device.delete', 'device', d.id, d.place_id, { name: d.name });
  res.json({ ok: true, data: { deleted: true } });
});

router.post('/devices/:id/rotate-token', authRequired, security.requirePermission('device.manage'), (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canPlace(req.user, d.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该设备' });
  const token = devicesRoute.makeToken();
  db.get().prepare('UPDATE devices SET ingest_token = ?, updated_at = ? WHERE id = ?').run(token, now(), d.id);
  audit(req.user.id, 'device.rotate_token', 'device', d.id, d.place_id, {});
  res.json({ ok: true, data: { ingestToken: token } });
});

router.post('/devices/:id/bind-code', authRequired, security.requirePermission('device.manage'), (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canPlace(req.user, d.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该设备' });
  const code = devicesRoute.makeBindCode();
  db.get().prepare('UPDATE devices SET bind_code = ?, owner_user_id = NULL, updated_at = ? WHERE id = ?').run(code, now(), d.id);
  audit(req.user.id, 'device.bind_code', 'device', d.id, d.place_id, {});
  res.json({ ok: true, data: { bindCode: code } });
});

router.post('/devices/:id/unbind', authRequired, security.requirePermission('device.manage'), (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canPlace(req.user, d.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该设备' });
  db.get().prepare('UPDATE devices SET owner_user_id = NULL, updated_at = ? WHERE id = ?').run(now(), d.id);
  audit(req.user.id, 'device.unbind', 'device', d.id, d.place_id, {});
  res.json({ ok: true, data: { unbound: true } });
});

module.exports = router;
