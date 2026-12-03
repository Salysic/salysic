'use strict';
/* 管理后台：总览、审计、导出、通知、设置与数据维护 */
const express = require('express');
const db = require('../db');
const security = require('../security');
const notify = require('../notify');
const { authRequired, canPlace, audit, id, now } = require('../middleware/auth');
const { incidentView } = require('./incidents');
const people = require('./admin_people');
const resources = require('./admin_resources');
const incidentAdmin = require('./admin_incidents');
const learningAdmin = require('./admin_learning');
const rescuerAdmin = require('./admin_rescuer');
const deviceAdmin = require('./admin_devices');
const telephony = require('../telephony');

const router = express.Router();

function isPlatform(user) {
  return (user.roles || []).some((r) => r.role === 'platform_admin');
}
function dayKey(iso) { return iso ? iso.slice(0, 10) : ''; }

/* ---------------- 总览 ---------------- */
router.get('/overview', authRequired, security.requirePermission('dashboard.view'), (req, res) => {
  const user = req.user;
  const incidents = db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC').all().filter((i) => canPlace(user, i.place_id));
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const activeRows = incidents.filter((i) => ['created', 'dispatched', 'enroute', 'arrived'].includes(i.status));
  const todayRows = incidents.filter((i) => dayKey(i.created_at) === today);
  const yesterdayRows = incidents.filter((i) => dayKey(i.created_at) === yesterday);
  const closed = incidents.filter((i) => i.status === 'closed');
  const responseSamples = incidents.filter((i) => i.dispatched_at).map((i) => (new Date(i.dispatched_at) - new Date(i.created_at)) / 60000);
  const avgResponse = responseSamples.length ? Math.round(responseSamples.reduce((a, b) => a + b, 0) / responseSamples.length * 10) / 10 : 0;

  const trend = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    trend.push({ date: d, count: incidents.filter((x) => dayKey(x.created_at) === d).length });
  }

  const vehicles = db.get().prepare('SELECT * FROM vehicles').all().filter((v) => canPlace(user, v.place_id));
  const vols = db.get().prepare('SELECT * FROM volunteers').all().filter((v) => canPlace(user, v.place_id));
  const aeds = db.get().prepare('SELECT * FROM aeds').all().filter((a) => canPlace(user, a.place_id));

  const staleDays = 30;
  const staleAeds = aeds.filter((a) => {
    if (!a.last_inspection_at) return true;
    return (Date.now() - new Date(a.last_inspection_at).getTime()) / 86400000 > staleDays;
  });
  const expiringAeds = aeds.filter((a) => a.electrode_expiry && a.electrode_expiry <= new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 7));

  const unread = db.get().prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(user.id);
  const places = db.get().prepare('SELECT * FROM places').all().filter((p) => canPlace(user, p.id));

  res.json({
    ok: true,
    data: {
      scope: {
        platform: isPlatform(user),
        places: places.length,
        placeNames: places.slice(0, 6).map((p) => p.name)
      },
      incidents: {
        active: activeRows.length,
        today: todayRows.length,
        yesterday: yesterdayRows.length,
        closed: closed.length,
        cancelled: incidents.filter((i) => i.status === 'cancelled').length,
        avgResponseMinutes: avgResponse,
        trend,
        recent: incidents.slice(0, 8).map((i) => {
          const v = incidentView(i);
          return {
            id: v.id, publicNo: v.publicNo, placeId: v.placeId, place: v.place,
            status: v.status, symptoms: v.symptoms, contact: v.contact,
            createdAt: v.createdAt, etaMinutes: v.dispatch ? v.dispatch.etaMinutes : null,
            vehicle: v.dispatch && v.dispatch.vehicle ? v.dispatch.vehicle.name : null
          };
        })
      },
      vehicles: {
        total: vehicles.length,
        patrol: vehicles.filter((v) => v.status === 'patrol').length,
        dispatching: vehicles.filter((v) => v.status === 'dispatching').length,
        onScene: vehicles.filter((v) => v.status === 'on_scene').length,
        charging: vehicles.filter((v) => v.status === 'charging').length,
        lowBattery: vehicles.filter((v) => v.battery <= 40).length
      },
      volunteers: {
        total: vols.length,
        online: vols.filter((v) => v.status === 'online').length,
        onDuty: vols.filter((v) => v.duty).length,
        pending: vols.filter((v) => v.pending).length
      },
      aeds: {
        total: aeds.length,
        normal: aeds.filter((a) => a.status === 'normal').length,
        pending: aeds.filter((a) => a.status === 'pending').length,
        fault: aeds.filter((a) => a.status === 'fault').length,
        stale: staleAeds.length,
        expiring: expiringAeds.length
      },
      alarms: [
        ...vehicles.filter((v) => v.battery <= 40).map((v) => ({ level: 'warning', type: 'vehicle', title: v.name + ' 电量 ' + v.battery + '%', entityId: v.id })),
        ...aeds.filter((a) => a.status === 'fault').map((a) => ({ level: 'critical', type: 'aed', title: a.name + ' 故障', entityId: a.id })),
        ...staleAeds.slice(0, 5).map((a) => ({ level: 'info', type: 'aed', title: a.name + ' 超 30 天未巡检', entityId: a.id })),
        ...vols.filter((v) => v.pending).slice(0, 5).map((v) => ({ level: 'info', type: 'volunteer', title: '志愿者资质待审核', entityId: v.id }))
      ],
      notifications: { unread: Number(unread.n) }
    }
  });
});

/* ---------------- 审计日志 ---------------- */
router.get('/audit', authRequired, security.requirePermission('audit.view'), (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.max(1, Math.min(200, Number(req.query.pageSize) || 30));
  const q = String(req.query.q || '').trim();
  let rows = db.get().prepare(`SELECT a.*, u.name AS user_name FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC LIMIT 2000`).all();
  rows = rows.filter((r) => !r.place_id || canPlace(req.user, r.place_id));
  if (req.query.action) rows = rows.filter((r) => r.action === req.query.action);
  if (req.query.entity) rows = rows.filter((r) => r.entity_type === req.query.entity);
  if (req.query.from) rows = rows.filter((r) => r.created_at.slice(0, 10) >= req.query.from);
  if (req.query.to) rows = rows.filter((r) => r.created_at.slice(0, 10) <= req.query.to);
  if (q) rows = rows.filter((r) => [r.action, r.entity_type, r.entity_id, r.user_name].some((v) => v && String(v).includes(q)));
  const total = rows.length;
  const items = rows.slice((page - 1) * pageSize, page * pageSize).map((r) => ({
    at: r.created_at, action: r.action, entity: r.entity_type, entityId: r.entity_id,
    placeId: r.place_id, user: r.user_name || r.user_id,
    payload: (() => { try { return JSON.parse(r.payload_json || '{}'); } catch (e) { return {}; } })()
  }));
  res.json({ ok: true, data: { items, total, page, pageSize } });
});

/* ---------------- 事件 CSV 导出 ---------------- */
function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

router.get('/export/incidents.csv', authRequired, security.requirePermission('incident.export'), (req, res) => {
  let rows = db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC').all().filter((r) => canPlace(req.user, r.place_id));
  if (req.query.status) rows = rows.filter((r) => r.status === req.query.status);
  if (req.query.placeId) rows = rows.filter((r) => r.place_id === req.query.placeId);
  if (req.query.from) rows = rows.filter((r) => r.created_at.slice(0, 10) >= req.query.from);
  if (req.query.to) rows = rows.filter((r) => r.created_at.slice(0, 10) <= req.query.to);
  const header = ['事件编号', '辖区', '状态', '创建时间', '派车时间', '到达时间', '结案时间', '联系人', '联系电话', '症状'].join(',');
  const body = rows.map((r) => [
    r.public_no, r.place_id, r.status, r.created_at, r.dispatched_at, r.arrived_at, r.closed_at,
    r.contact_name, r.contact_phone,
    (() => { try { return JSON.parse(r.symptoms_json || '[]').join('/'); } catch (e) { return ''; } })()
  ].map(csvCell).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="incidents.csv"');
  res.send('\ufeff' + header + '\n' + body + '\n');
});

/* ---------------- 协议版本 ---------------- */
router.post('/legal', authRequired, security.requirePermission('setting.manage'), (req, res) => {
  const { version, body } = req.body || {};
  if (!version || !body) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请提供版本号与正文' });
  const exists = db.get().prepare('SELECT version FROM legal_versions WHERE version = ?').get(version);
  if (exists) return res.status(409).json({ ok: false, code: 'LEGAL_VERSION_EXISTS', message: '该版本已存在' });
  db.get().prepare('INSERT INTO legal_versions (version,body,published_at) VALUES (?,?,?)').run(version, body, now());
  audit(req.user.id, 'legal.publish', 'legal', version, null, { version });
  res.status(201).json({ ok: true, data: { version, published: true } });
});

/* ---------------- 系统设置 ---------------- */
function getSetting(key, fallback) {
  const row = db.get().prepare('SELECT value_json FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try { return JSON.parse(row.value_json); } catch (e) { return fallback; }
}

router.get('/settings', authRequired, security.requirePermission('setting.manage'), (req, res) => {
  res.json({
    ok: true,
    data: {
      amapKey: getSetting('amap.key', process.env.AMAP_JS_KEY || ''),
      amapSecurityCode: getSetting('amap.securityCode', process.env.AMAP_SECURITY_CODE || ''),
      pushEnabled: getSetting('notify.pushEnabled', true),
      organizationName: getSetting('org.name', '救在身边 · 急救调度平台'),
      telephony: telephony.status()
    }
  });
});

router.put('/settings', authRequired, security.requirePermission('setting.manage'), (req, res) => {
  const b = req.body || {};
  const allowed = { 'amap.key': b.amapKey, 'amap.securityCode': b.amapSecurityCode, 'notify.pushEnabled': b.pushEnabled, 'org.name': b.organizationName };
  if (b.telephony && typeof b.telephony === 'object') {
    const t = b.telephony;
    if (t.provider !== undefined) allowed['telephony.provider'] = t.provider === 'aliyun' ? 'aliyun' : 'system';
    ['accessKeyId', 'poolKey', 'regionId', 'callbackToken'].forEach((k) => {
      if (t[k] !== undefined) allowed['telephony.' + k] = String(t[k] || '').trim();
    });
    if (t.accessKeySecret !== undefined) {
      const secret = String(t.accessKeySecret || '').trim();
      if (secret && !secret.startsWith('******')) allowed['telephony.accessKeySecret'] = secret;
    }
    if (t.expireMinutes !== undefined) allowed['telephony.expireMinutes'] = Math.min(1440, Math.max(5, Number(t.expireMinutes) || 30));
    if (t.recording !== undefined) allowed['telephony.recording'] = !!t.recording;
  }
  const upsert = db.get().prepare(`INSERT INTO settings (key,value_json,updated_by,updated_at) VALUES (?,?,?,?)
    ON CONFLICT (key) DO UPDATE SET value_json=excluded.value_json, updated_by=excluded.updated_by, updated_at=excluded.updated_at`);
  Object.keys(allowed).forEach((key) => {
    if (allowed[key] === undefined) return;
    upsert.run(key, JSON.stringify(allowed[key]), req.user.id, now());
  });
  audit(req.user.id, 'setting.update', 'setting', null, null, { keys: Object.keys(allowed).filter((k) => allowed[k] !== undefined) });
  res.json({ ok: true, data: { updated: true } });
});

router.get('/map-config', authRequired, security.requirePermission('dashboard.view'), (req, res) => {
  res.json({
    ok: true,
    data: {
      key: getSetting('amap.key', process.env.AMAP_JS_KEY || ''),
      securityCode: getSetting('amap.securityCode', process.env.AMAP_SECURITY_CODE || '')
    }
  });
});

/* ---------------- 通知中心（管理端） ---------------- */
router.get('/notifications', authRequired, security.requirePermission('notification.view'), (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(req.query.pageSize) || 20));
  const unread = req.query.unread === '1';
  let rows = db.get().prepare(`SELECT * FROM notifications WHERE user_id = ? ${unread ? 'AND read_at IS NULL' : ''}
    ORDER BY created_at DESC LIMIT 500`).all(req.user.id);
  if (req.query.type) rows = rows.filter((r) => r.type === req.query.type);
  if (req.query.level) rows = rows.filter((r) => r.level === req.query.level);
  const total = rows.length;
  const items = rows.slice((page - 1) * pageSize, page * pageSize).map((r) => ({
    id: r.id, type: r.type, level: r.level, title: r.title, body: r.body,
    entityType: r.entity_type, entityId: r.entity_id, read: !!r.read_at, createdAt: r.created_at
  }));
  const count = db.get().prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(req.user.id);
  res.json({ ok: true, data: { items, total, page, pageSize, unread: Number(count.n) } });
});

router.get('/notifications/unread-count', authRequired, security.requirePermission('notification.view'), (req, res) => {
  const count = db.get().prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(req.user.id);
  res.json({ ok: true, data: { unread: Number(count.n) } });
});

router.post('/notifications/:id/read', authRequired, security.requirePermission('notification.view'), (req, res) => {
  const row = db.get().prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '通知不存在' });
  if (!row.read_at) db.get().prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(now(), row.id);
  res.json({ ok: true, data: { id: row.id, read: true } });
});

router.post('/notifications/read', authRequired, security.requirePermission('notification.view'), (req, res) => {
  const ids = Array.isArray((req.body || {}).ids) ? req.body.ids : [];
  const upd = db.get().prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?');
  ids.forEach((nid) => upd.run(now(), nid, req.user.id));
  res.json({ ok: true, data: { read: ids.length } });
});

router.post('/notifications/read-all', authRequired, security.requirePermission('notification.view'), (req, res) => {
  db.get().prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(now(), req.user.id);
  res.json({ ok: true, data: { read: true } });
});

router.post('/notifications', authRequired, security.requirePermission('notification.send'), (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写通知标题' });
  const placeId = b.placeId || null;
  if (placeId && !canPlace(req.user, placeId)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权向该辖区发送通知' });
  }
  let targets = [];
  if (Array.isArray(b.userIds) && b.userIds.length) {
    targets = b.userIds;
  } else {
    const roleCodes = Array.isArray(b.roles) && b.roles.length ? b.roles : null;
    const roleRows = db.get().prepare('SELECT user_id, role, place_id FROM user_roles').all();
    const candidate = roleRows.filter((r) => (!roleCodes || roleCodes.includes(r.role)) && (!placeId || r.place_id === placeId));
    const users = new Map();
    candidate.forEach((r) => {
      if (!users.has(r.user_id)) {
        const u = db.get().prepare('SELECT id,name FROM users WHERE id = ? AND disabled_at IS NULL').get(r.user_id);
        if (u) users.set(r.user_id, u);
      }
    });
    targets = Array.from(users.keys()).filter((uid) => {
      if (isPlatform(req.user)) return true;
      const roles = roleRows.filter((r) => r.user_id === uid);
      return roles.some((r) => !r.place_id || canPlace(req.user, r.place_id));
    });
  }
  if (!targets.length) return res.status(400).json({ ok: false, code: 'NO_TARGET', message: '没有符合条件的接收人' });
  const created = notify.notifyUsers(targets, {
    type: b.type || 'admin.broadcast', level: b.level || 'info',
    title: b.title, body: b.body || '', placeId,
    entityType: 'notification', entityId: null
  });
  audit(req.user.id, 'notification.send', 'notification', null, placeId, { count: created.length, title: b.title });
  res.status(201).json({ ok: true, data: { sent: created.length } });
});

/* ---------------- 数据维护 ---------------- */
router.post('/maintenance/clear', authRequired, security.requirePermission('setting.manage'), (req, res) => {
  const b = req.body || {};
  if (b.confirm !== 'CLEAR') {
    return res.status(400).json({ ok: false, code: 'CONFIRM_REQUIRED', message: '请输入 CLEAR 确认清空' });
  }
  const targets = Array.isArray(b.targets) && b.targets.length ? b.targets : ['incidents', 'notifications', 'audit', 'tasks', 'devices'];
  const d = db.get();
  if (targets.includes('incidents')) {
    d.prepare('DELETE FROM dispatches').run();
    d.prepare('DELETE FROM dispatch_events').run();
    d.prepare('DELETE FROM vehicle_commands').run();
    d.prepare('DELETE FROM incidents').run();
    d.prepare("UPDATE vehicles SET status='patrol', eta_minutes=NULL WHERE status IN ('dispatching','on_scene')").run();
  }
  if (targets.includes('notifications')) {
    d.prepare('DELETE FROM notification_deliveries').run();
    d.prepare('DELETE FROM notifications').run();
  }
  if (targets.includes('tasks')) {
    d.prepare('DELETE FROM task_assignments').run();
    d.prepare("UPDATE tasks SET status='open'").run();
  }
  if (targets.includes('devices')) {
    d.prepare('DELETE FROM device_alerts').run();
    d.prepare('DELETE FROM sync_ops WHERE op_type = ?').run('device.alert');
  }
  if (targets.includes('audit')) d.prepare('DELETE FROM audit_logs').run();
  audit(req.user.id, 'maintenance.clear', 'system', null, null, { targets });
  res.json({ ok: true, data: { cleared: targets } });
});

/* 子路由：用户/组织/角色、资源、事件调度 */
router.use(people.router);
router.use(resources.router);
router.use(incidentAdmin);
router.use(learningAdmin);
router.use(rescuerAdmin);
router.use(deviceAdmin);

module.exports = router;
