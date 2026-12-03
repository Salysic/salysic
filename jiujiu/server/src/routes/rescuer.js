'use strict';
/* App：救护员认证申请。审核通过后自动成为对应辖区的救护员（志愿者）。 */
const express = require('express');
const db = require('../db');
const { authRequired, canPlace, audit, id, now } = require('../middleware/auth');

const router = express.Router();

function placeName(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}
function myVolunteer(userId) {
  return db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(userId);
}
function view(a, detail) {
  return {
    id: a.id, placeId: a.place_id, place: placeName(a.place_id),
    realName: a.real_name, phone: a.phone,
    certType: a.cert_type, certNo: a.cert_no, certIssuer: a.cert_issuer,
    status: a.status, reviewNote: a.review_note, createdAt: a.created_at, reviewedAt: a.reviewed_at,
    hasImage: !!a.cert_image,
    certImage: detail ? a.cert_image : undefined
  };
}

router.get('/rescuer/application', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM rescuer_applications WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(req.user.id);
  const vol = myVolunteer(req.user.id);
  let certs = [];
  if (vol) {
    try { certs = JSON.parse(vol.certs_json) || []; } catch (e) { certs = []; }
  }
  // 已认证：存量已审核通过的志愿者（即使没有线上申请记录）也视为已认证
  const certified = !!vol && !vol.pending && vol.status !== 'rejected' && certs.some((c) => c && c !== '待审核');
  const certStatus = certified ? 'certified' : row ? row.status : 'none';
  res.json({
    ok: true,
    data: {
      application: row ? view(row, false) : null,
      volunteer: vol ? {
        id: vol.id, placeId: vol.place_id, place: placeName(vol.place_id),
        level: vol.level, pending: !!vol.pending, status: vol.status,
        certs, certifiedAt: vol.verified_at || null
      } : null,
      certified,
      certStatus
    }
  });
});

router.post('/rescuer/application', authRequired, (req, res) => {
  const b = req.body || {};
  const realName = String(b.realName || '').trim();
  const phone = String(b.phone || '').trim();
  const certNo = String(b.certNo || '').trim();
  const certType = String(b.certType || '').trim();
  if (!realName || !phone || !certType || !certNo) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写姓名、手机号、证件类型与证件编号' });
  }
  const placeId = b.placeId || (req.user.roles[0] && req.user.roles[0].place_id);
  if (!placeId) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请选择所属辖区' });
  if (!canPlace(req.user, placeId)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权申请该辖区' });
  }
  const pending = db.get().prepare("SELECT * FROM rescuer_applications WHERE user_id = ? AND status = 'pending'").get(req.user.id);
  if (pending) return res.status(409).json({ ok: false, code: 'ALREADY_PENDING', message: '已有待审核的认证申请' });
  const vol = myVolunteer(req.user.id);
  let volCerts = [];
  try { volCerts = vol ? (JSON.parse(vol.certs_json) || []) : []; } catch (e) { volCerts = []; }
  if (vol && !vol.pending && vol.status !== 'rejected' && volCerts.some((c) => c && c !== '待审核')) {
    return res.status(409).json({ ok: false, code: 'ALREADY_CERTIFIED', message: '你已完成救护员认证，无需重复申请' });
  }
  const image = typeof b.certImage === 'string' ? b.certImage : '';
  if (image && (!/^data:image\/(png|jpe?g|webp);base64,/.test(image) || image.length > 900000)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '证件照片格式不正确或图片过大（请小于 600KB）' });
  }
  const aid = id('rsa');
  db.get().prepare(`INSERT INTO rescuer_applications
    (id,user_id,place_id,real_name,phone,cert_type,cert_no,cert_issuer,cert_image,status,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(aid, req.user.id, placeId, realName, phone, certType, certNo, String(b.certIssuer || ''), image, 'pending', now());
  audit(req.user.id, 'rescuer.apply', 'rescuer_application', aid, placeId, { certType });
  res.status(201).json({ ok: true, data: view(db.get().prepare('SELECT * FROM rescuer_applications WHERE id = ?').get(aid), false) });
});

module.exports = router;
