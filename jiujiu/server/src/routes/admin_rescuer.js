'use strict';
/* 管理后台：救护员认证申请审核。通过后自动建立/激活救护员档案。 */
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
function view(a, detail) {
  return {
    id: a.id, userId: a.user_id, placeId: a.place_id, place: placeName(a.place_id),
    realName: a.real_name, phone: a.phone,
    certType: a.cert_type, certNo: a.cert_no, certIssuer: a.cert_issuer,
    status: a.status, reviewNote: a.review_note, createdAt: a.created_at, reviewedAt: a.reviewed_at,
    hasImage: !!a.cert_image, certImage: detail ? a.cert_image : undefined
  };
}

router.get('/rescuer-applications', authRequired, security.requirePermission('volunteer.view'), (req, res) => {
  let rows = db.get().prepare('SELECT * FROM rescuer_applications ORDER BY created_at DESC').all()
    .filter((a) => canPlace(req.user, a.place_id));
  if (req.query.status) rows = rows.filter((a) => a.status === req.query.status);
  res.json({ ok: true, data: { items: rows.map((a) => view(a, false)) } });
});

router.get('/rescuer-applications/:id', authRequired, security.requirePermission('volunteer.view'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM rescuer_applications WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '申请不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该申请' });
  res.json({ ok: true, data: view(a, true) });
});

router.post('/rescuer-applications/:id/review', authRequired, security.requirePermission('volunteer.verify'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM rescuer_applications WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '申请不存在' });
  if (!canPlace(req.user, a.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权审核该申请' });
  if (a.status !== 'pending') return res.status(409).json({ ok: false, code: 'ALREADY_REVIEWED', message: '该申请已处理' });
  const b = req.body || {};
  const decision = b.decision === 'rejected' ? 'rejected' : 'approved';
  db.get().prepare('UPDATE rescuer_applications SET status=?, review_note=?, reviewer_id=?, reviewed_at=? WHERE id=?')
    .run(decision, String(b.note || ''), req.user.id, now(), a.id);

  if (decision === 'approved') {
    const vol = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(a.user_id);
    if (vol) {
      let certs = [];
      try { certs = JSON.parse(vol.certs_json); } catch (e) { certs = []; }
      if (a.cert_type && !certs.includes(a.cert_type)) certs.push(a.cert_type);
      db.get().prepare('UPDATE volunteers SET pending=0, status=?, certs_json=?, verified_by=?, verified_at=?, level=? WHERE id=?')
        .run(vol.status === 'rejected' ? 'offline' : vol.status, JSON.stringify(certs), req.user.id, now(), vol.level || '一星志愿者', vol.id);
    } else {
      db.get().prepare(`INSERT INTO volunteers (id,user_id,place_id,level,certs_json,status,duty,pending,hours_total,verified_by,verified_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id('vol'), a.user_id, a.place_id, '一星志愿者', JSON.stringify([a.cert_type || '红十字救护员证']),
          'offline', 0, 0, 0, req.user.id, now());
    }
    db.get().prepare('INSERT OR IGNORE INTO user_roles (user_id,role,place_id) VALUES (?,?,?)').run(a.user_id, 'volunteer', a.place_id);
  }

  notify.notifyUsers([a.user_id], {
    type: 'rescuer.review', level: decision === 'approved' ? 'success' : 'warning',
    title: decision === 'approved' ? '救护员认证已通过' : '救护员认证未通过',
    body: decision === 'approved'
      ? '你提交的救护员认证已通过审核，现在可以在个人中心开启值守。'
      : ('认证申请未通过：' + (String(b.note || '').trim() || '资料不完整，请补充后重新提交')),
    entityType: 'rescuer_application', entityId: a.id, placeId: a.place_id
  });
  audit(req.user.id, 'rescuer.review', 'rescuer_application', a.id, a.place_id, { decision });
  res.json({ ok: true, data: { id: a.id, status: decision } });
});

module.exports = router;
