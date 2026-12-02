'use strict';
const express = require('express');
const db = require('../db');
const { authRequired, requireRole, canPlace, audit, id, now } = require('../middleware/auth');

const router = express.Router();
const ADMIN_ROLES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'];

function visible(user, rows, key) {
  return rows.filter((r) => canPlace(user, r[key]));
}

/* ---------------- 总览 KPI ---------------- */
router.get('/overview', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const incidents = db.get().prepare('SELECT * FROM incidents').all();
  const mineIncidents = visible(req.user, incidents, 'place_id');
  const active = mineIncidents.filter((i) => ['created', 'dispatched', 'enroute', 'arrived'].includes(i.status)).length;
  const today = mineIncidents.filter((i) => i.created_at && i.created_at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const recent = mineIncidents
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 5)
    .map((i) => ({ publicNo: i.public_no, placeId: i.place_id, status: i.status, createdAt: i.created_at }));

  const vehicles = visible(req.user, db.get().prepare('SELECT * FROM vehicles').all(), 'place_id');
  const vols = visible(req.user, db.get().prepare('SELECT * FROM volunteers').all(), 'place_id');
  const aeds = visible(req.user, db.get().prepare('SELECT * FROM aeds').all(), 'place_id');

  res.json({
    ok: true,
    data: {
      incidents: { active, today, recent },
      vehicles: {
        total: vehicles.length,
        patrol: vehicles.filter((v) => v.status === 'patrol').length,
        dispatching: vehicles.filter((v) => v.status === 'dispatching').length,
        charging: vehicles.filter((v) => v.status === 'charging').length,
        lowBattery: vehicles.filter((v) => v.battery <= 40).length
      },
      volunteers: {
        total: vols.length,
        online: vols.filter((v) => v.status === 'online').length,
        pending: vols.filter((v) => v.pending).length
      },
      aeds: {
        total: aeds.length,
        normal: aeds.filter((a) => a.status === 'normal').length,
        pending: aeds.filter((a) => a.status === 'pending').length,
        fault: aeds.filter((a) => a.status === 'fault').length
      }
    }
  });
});

/* ---------------- 审计日志 ---------------- */
router.get('/audit', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const rows = db.get().prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 300').all();
  const items = rows
    .filter((r) => !r.place_id || canPlace(req.user, r.place_id))
    .map((r) => ({ at: r.created_at, action: r.action, entity: r.entity_type, entityId: r.entity_id, placeId: r.place_id }));
  res.json({ ok: true, data: { items } });
});

/* ---------------- 事件 CSV 导出 ---------------- */
function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

router.get('/export/incidents.csv', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const rows = visible(req.user, db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC').all(), 'place_id');
  const header = ['事件编号', '辖区', '状态', '创建时间', '联系人', '联系电话', '症状'].join(',');
  const body = rows.map((r) => [
    r.public_no, r.place_id, r.status, r.created_at, r.contact_name, r.contact_phone,
    (() => { try { return JSON.parse(r.symptoms_json || '[]').join('/'); } catch (e) { return ''; } })()
  ].map(csvCell).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="incidents.csv"');
  res.send('\ufeff' + header + '\n' + body + '\n');
});

/* ---------------- 发布协议版本 ---------------- */
router.post('/legal', authRequired, requireRole('platform_admin'), (req, res) => {
  const { version, body } = req.body || {};
  if (!version || !body) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请提供版本号与正文' });
  const exists = db.get().prepare('SELECT version FROM legal_versions WHERE version = ?').get(version);
  if (exists) return res.status(409).json({ ok: false, code: 'LEGAL_VERSION_EXISTS', message: '该版本已存在' });
  db.get().prepare('INSERT INTO legal_versions (version,body,published_at) VALUES (?,?,?)').run(version, body, now());
  audit(req.user.id, 'legal.publish', 'legal', version, null, { version });
  res.status(201).json({ ok: true, data: { version, published: true } });
});

module.exports = router;
