'use strict';
const express = require('express');
const db = require('../db');
const { authRequired, audit, id, now } = require('../middleware/auth');

const router = express.Router();

router.get('/health', authRequired, (req, res) => {
  let row = db.get().prepare('SELECT * FROM health_profiles WHERE user_id = ?').get(req.user.id);
  if (!row) {
    db.get().prepare('INSERT INTO health_profiles (user_id,name,age,blood,allergy,history,meds,version,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(req.user.id, req.user.name, '', '', '', '', '', 1, now());
    row = db.get().prepare('SELECT * FROM health_profiles WHERE user_id = ?').get(req.user.id);
  }
  res.json({
    ok: true,
    data: {
      name: row.name, age: row.age, blood: row.blood, allergy: row.allergy,
      history: row.history, meds: row.meds, version: row.version, updatedAt: row.updated_at
    }
  });
});

router.put('/health', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT version FROM health_profiles WHERE user_id = ?').get(req.user.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '健康档案不存在' });
  const ifMatch = Number(req.headers['if-match'] || req.body.version || row.version);
  if (ifMatch !== row.version) {
    return res.status(409).json({ ok: false, code: 'CONFLICT_VERSION', message: '档案已在其他设备更新，请刷新后重试', data: { version: row.version } });
  }
  const b = req.body || {};
  db.get().prepare('UPDATE health_profiles SET name=?,age=?,blood=?,allergy=?,history=?,meds=?,version=version+1,updated_at=? WHERE user_id=?')
    .run(b.name || '', b.age || '', b.blood || '', b.allergy || '', b.history || '', b.meds || '', now(), req.user.id);
  audit(req.user.id, 'health.update', 'health', req.user.id, null, {});
  res.json({ ok: true, data: { version: row.version + 1 } });
});

router.get('/contacts', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM contacts WHERE user_id = ?').all(req.user.id);
  res.json({ ok: true, data: { items: rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone, relation: r.relation, notify: !!r.notify })) } });
});

router.post('/contacts', authRequired, (req, res) => {
  const { name, phone, relation } = req.body || {};
  if (!name || !phone) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写姓名与电话' });
  const cid = id('ct');
  db.get().prepare('INSERT INTO contacts (id,user_id,name,phone,relation,notify) VALUES (?,?,?,?,?,?)').run(cid, req.user.id, name, phone, relation || '', 1);
  res.status(201).json({ ok: true, data: { id: cid } });
});

router.put('/contacts/:id', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '联系人不存在' });
  const b = req.body || {};
  db.get().prepare('UPDATE contacts SET name=?,phone=?,relation=?,notify=? WHERE id=? AND user_id=?')
    .run(b.name || '', b.phone || '', b.relation || '', b.notify ? 1 : 0, req.params.id, req.user.id);
  res.json({ ok: true, data: { updated: true } });
});

router.delete('/contacts/:id', authRequired, (req, res) => {
  db.get().prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true, data: { deleted: true } });
});

module.exports = router;
