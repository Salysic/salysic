'use strict';
/* 智能设备：用户绑定、设备详情、遥测/告警接入与演示告警。
 * 真实接入：设备侧携带 ingest_token 调用 POST /api/v1/device-ingest，
 * 服务端更新在线状态、写入遥测与告警事件，并在危急告警时通知设备主人与辖区管理人员。 */
const crypto = require('crypto');
const express = require('express');
const db = require('../db');
const notify = require('../notify');
const { authRequired, canPlace, id, now } = require('../middleware/auth');

const router = express.Router();

const TYPE_LABEL = { wearable: '可穿戴设备', aed: 'AED 物联网', vehicle: '车载终端', gateway: '急救网关' };
const STATUS_LABEL = { online: '在线', offline: '离线', alarm: '告警', maintenance: '维护中' };

function placeName(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}
function userName(userId) {
  if (!userId) return '';
  const u = db.get().prepare('SELECT name FROM users WHERE id = ?').get(userId);
  return u ? u.name : '';
}
function parseMeta(v) {
  if (!v) return {};
  try { return typeof v === 'object' ? v : JSON.parse(v); } catch (e) { return {}; }
}
function deviceView(d, withSecret) {
  return {
    id: d.id, placeId: d.place_id, place: placeName(d.place_id),
    type: d.type, typeLabel: TYPE_LABEL[d.type] || d.type,
    name: d.name, model: d.model || '', serialNo: d.serial_no || '',
    status: d.status, statusLabel: STATUS_LABEL[d.status] || d.status,
    battery: d.battery, ownerUserId: d.owner_user_id || null, ownerName: userName(d.owner_user_id),
    refId: d.ref_id || null, meta: parseMeta(d.meta_json),
    lastSeenAt: d.last_seen_at, createdAt: d.created_at,
    bindCode: withSecret ? d.bind_code : undefined,
    hasToken: !!d.ingest_token,
    ingestToken: withSecret ? d.ingest_token : undefined
  };
}
function latestTelemetry(deviceId, limit = 20) {
  return db.get().prepare('SELECT * FROM device_telemetry WHERE device_id = ? ORDER BY at DESC LIMIT ?').all(deviceId, limit)
    .map((t) => ({ id: t.id, hr: t.hr, spo2: t.spo2, lat: t.lat, lng: t.lng, battery: t.battery, at: t.at }));
}
function eventsOf(deviceId, limit = 20) {
  return db.get().prepare('SELECT * FROM device_events WHERE device_id = ? ORDER BY created_at DESC LIMIT ?').all(deviceId, limit)
    .map((e) => ({ id: e.id, level: e.level, type: e.type, message: e.message, createdAt: e.created_at }));
}
function lastEvent(deviceId) {
  const e = db.get().prepare('SELECT * FROM device_events WHERE device_id = ? ORDER BY created_at DESC LIMIT 1').get(deviceId);
  return e ? { level: e.level, type: e.type, message: e.message, createdAt: e.created_at } : null;
}
function addEvent(device, userId, level, type, message) {
  const eid = id('dev-ev');
  db.get().prepare('INSERT INTO device_events (id,device_id,user_id,level,type,message,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(eid, device.id, userId || null, level, type, message, now());
  return eid;
}
function canAccessDevice(user, d) {
  if (d.owner_user_id === user.id) return true;
  if (d.type === 'wearable' && d.owner_user_id) return false;
  return canPlace(user, d.place_id);
}
function makeBindCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i += 1) code += alphabet[crypto.randomInt(0, alphabet.length)];
  return 'JJ-' + code.slice(0, 4) + '-' + code.slice(4);
}
function makeToken() {
  return crypto.randomBytes(20).toString('hex');
}

/* 用户设备列表：我的设备 + 辖区公共设备（AED/车载） */
router.get('/devices', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM devices ORDER BY (type = \'wearable\') DESC, created_at DESC').all();
  const mine = [];
  const shared = [];
  rows.forEach((d) => {
    if (d.owner_user_id === req.user.id) mine.push(deviceView(d, false));
    else if (d.type !== 'wearable' && !d.owner_user_id && canPlace(req.user, d.place_id)) shared.push(deviceView(d, false));
  });
  res.json({ ok: true, data: { mine, shared, types: TYPE_LABEL } });
});

/* 绑定码绑定 */
router.post('/devices/bind', authRequired, (req, res) => {
  const code = String((req.body || {}).code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请输入设备绑定码' });
  const d = db.get().prepare('SELECT * FROM devices WHERE UPPER(bind_code) = ?').get(code);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '绑定码无效或已被使用' });
  if (d.owner_user_id && d.owner_user_id !== req.user.id) {
    return res.status(409).json({ ok: false, code: 'ALREADY_BOUND', message: '该设备已被其他账号绑定' });
  }
  db.get().prepare("UPDATE devices SET owner_user_id = ?, bind_code = NULL, updated_at = ? WHERE id = ?")
    .run(req.user.id, now(), d.id);
  addEvent(d, req.user.id, 'info', 'bind', req.user.name + ' 绑定设备 ' + d.name);
  const updated = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(d.id);
  res.status(201).json({ ok: true, data: { device: deviceView(updated, false) } });
});

router.post('/devices/:id/unbind', authRequired, (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (d.owner_user_id !== req.user.id) return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: '只能解绑自己的设备' });
  db.get().prepare("UPDATE devices SET owner_user_id = NULL, status = 'offline', updated_at = ? WHERE id = ?").run(now(), d.id);
  addEvent(d, req.user.id, 'info', 'unbind', req.user.name + ' 解绑设备 ' + d.name);
  res.json({ ok: true, data: { unbound: true } });
});

router.get('/devices/:id', authRequired, (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (!canAccessDevice(req.user, d)) return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: '无权查看该设备' });
  res.json({
    ok: true,
    data: {
      device: deviceView(d, false),
      telemetry: latestTelemetry(d.id),
      events: eventsOf(d.id),
      linked: d.ref_id ? { type: d.type, id: d.ref_id } : null,
      mine: d.owner_user_id === req.user.id
    }
  });
});

/* App 内演示告警：写入事件并通知本人，方便验证告警链路 */
router.post('/devices/:id/test-alert', authRequired, (req, res) => {
  const d = db.get().prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '设备不存在' });
  if (d.owner_user_id !== req.user.id) return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: '只能对自己的设备发起测试' });
  const eid = addEvent(d, req.user.id, 'critical', 'sos', '设备 ' + d.name + ' 触发一键告警（测试）');
  db.get().prepare("UPDATE devices SET status = 'alarm', updated_at = ? WHERE id = ?").run(now(), d.id);
  notify.notifyUsers([req.user.id], {
    type: 'device.alert', level: 'critical', title: '设备告警（测试）',
    body: d.name + ' 已触发一键告警，请确认现场情况。', entityType: 'device', entityId: d.id, placeId: d.place_id
  });
  res.status(201).json({ ok: true, data: { eventId: eid, status: 'alarm' } });
});

/* ---------------- 设备接入（无需用户登录，使用设备令牌） ---------------- */
function tokenMatches(a, b) {
  if (!a || !b) return false;
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

router.post('/device-ingest', (req, res) => {
  const token = req.headers['x-device-token'] || (req.body || {}).token;
  if (!token) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '缺少设备令牌' });
  const d = db.get().prepare('SELECT * FROM devices WHERE ingest_token = ?').get(String(token));
  if (!d || !tokenMatches(token, d.ingest_token)) {
    return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '设备令牌无效' });
  }
  const b = req.body || {};
  const num = (v, min, max) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const hr = num(b.hr, 10, 300);
  const spo2 = num(b.spo2, 50, 100);
  const lat = num(b.lat, -90, 90);
  const lng = num(b.lng, -180, 180);
  const battery = num(b.battery, 0, 100);
  const ts = now();
  db.get().prepare('INSERT INTO device_telemetry (id,device_id,hr,spo2,lat,lng,battery,payload_json,at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id('tel'), d.id, hr, spo2, lat, lng, battery, JSON.stringify(b).slice(0, 2000), ts);

  const alerts = [];
  if (b.sos || b.fall || b.type === 'sos' || b.type === 'fall') {
    alerts.push(['critical', 'sos', (b.fall || b.type === 'fall') ? '检测到跌倒，已触发紧急告警' : '设备触发一键紧急告警']);
  }
  if (hr !== null && (hr >= 180 || hr <= 35)) alerts.push(['critical', 'heart_rate', '心率异常：' + hr + ' 次/分']);
  if (spo2 !== null && spo2 < 88) alerts.push(['warning', 'spo2', '血氧偏低：' + spo2 + '%']);
  if (battery !== null && battery <= 15) alerts.push(['warning', 'battery', '设备电量偏低：' + battery + '%']);

  const eventIds = alerts.map((a) => addEvent(d, d.owner_user_id, a[0], a[1], a[2]));
  const status = alerts.some((a) => a[0] === 'critical') ? 'alarm' : 'online';
  db.get().prepare('UPDATE devices SET status = ?, battery = COALESCE(?, battery), last_seen_at = ?, updated_at = ? WHERE id = ?')
    .run(status, battery, ts, ts, d.id);

  if (alerts.some((a) => a[0] === 'critical')) {
    const targets = [];
    if (d.owner_user_id) targets.push(d.owner_user_id);
    notify.notifyUsers(targets, {
      type: 'device.alert', level: 'critical', title: '智能设备紧急告警',
      body: d.name + '：' + alerts[0][2], entityType: 'device', entityId: d.id, placeId: d.place_id
    });
    notify.notifyPlaceStaff(d.place_id, {
      type: 'device.alert', level: 'critical', title: '辖区设备紧急告警',
      body: d.name + '（' + (TYPE_LABEL[d.type] || d.type) + '）：' + alerts[0][2],
      entityType: 'device', entityId: d.id
    }, ['device.view']);
  }

  res.status(201).json({ ok: true, data: { deviceId: d.id, status, events: eventIds, at: ts } });
});

module.exports = router;
module.exports.deviceView = deviceView;
module.exports.latestTelemetry = latestTelemetry;
module.exports.eventsOf = eventsOf;
module.exports.lastEvent = lastEvent;
module.exports.makeBindCode = makeBindCode;
module.exports.makeToken = makeToken;
module.exports.TYPE_LABEL = TYPE_LABEL;
module.exports.STATUS_LABEL = STATUS_LABEL;
