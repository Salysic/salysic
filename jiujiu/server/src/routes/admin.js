'use strict';
const express = require('express');
const db = require('../db');
const { authRequired, requireRole, canPlace, audit, now } = require('../middleware/auth');

const router = express.Router();
const ADMIN_ROLES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'];

router.get('/admin/overview', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const incidents = db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC').all().filter((i) => canPlace(req.user, i.place_id));
  const vehicles = db.get().prepare('SELECT * FROM vehicles').all().filter((v) => canPlace(req.user, v.place_id));
  const volunteers = db.get().prepare('SELECT * FROM volunteers').all().filter((v) => canPlace(req.user, v.place_id));
  const aeds = db.get().prepare('SELECT * FROM aeds').all().filter((a) => canPlace(req.user, a.place_id));
  res.json({
    ok: true,
    data: {
      incidents: {
        total: incidents.length,
        active: incidents.filter((i) => ['created', 'dispatched', 'arrived'].includes(i.status)).length,
        today: incidents.filter((i) => i.created_at.slice(0, 10) === now().slice(0, 10)).length,
        recent: incidents.slice(0, 10).map((i) => ({
          id: i.id, publicNo: i.public_no, status: i.status, placeId: i.place_id,
          createdAt: i.created_at, contactName: i.contact_name
        }))
      },
      vehicles: {
        total: vehicles.length,
        patrol: vehicles.filter((v) => v.status === 'patrol').length,
        dispatching: vehicles.filter((v) => v.status === 'dispatching').length,
        charging: vehicles.filter((v) => v.status === 'charging').length,
        lowBattery: vehicles.filter((v) => v.battery <= 40).length
      },
      volunteers: {
        total: volunteers.length,
        online: volunteers.filter((v) => v.status === 'online').length,
        pending: volunteers.filter((v) => v.pending).length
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

router.get('/admin/audit', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const rows = db.get().prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200').all()
    .filter((r) => !r.place_id || canPlace(req.user, r.place_id));
  res.json({
    ok: true,
    data: {
      items: rows.slice(0, 100).map((r) => ({
        id: r.id, action: r.action, entity: r.entity, entityId: r.entity_id,
        placeId: r.place_id, at: r.created_at, meta: JSON.parse(r.meta_json || '{}')
      }))
    }
  });
});

router.post('/admin/legal', authRequired, requireRole('platform_admin'), (req, res) => {
  const { version, body } = req.body || {};
  if (!version || !body) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写版本与正文' });
  db.get().prepare('INSERT INTO legal_versions (version,body,published_at) VALUES (?,?,?)').run(version, body, now());
  audit(req.user.id, 'legal.publish', 'legal', version, null, {});
  res.status(201).json({ ok: true, data: { version, publishedAt: now() } });
});

router.get('/admin/export/incidents.csv', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const rows = db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC').all().filter((i) => canPlace(req.user, i.place_id));
  const head = 'public_no,status,place_id,contact,created_at,dispatched_at,arrived_at\n';
  const body = rows.map((i) => [i.public_no, i.status, i.place_id, i.contact_name, i.created_at, i.dispatched_at || '', i.arrived_at || ''].join(',')).join('\n');
  audit(req.user.id, 'admin.export', 'incident', null, null, { count: rows.length });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="incidents.csv"');
  res.send('\ufeff' + head + body);
});

module.exports = router;
