'use strict';
const express = require('express');
const db = require('../db');
const { authRequired, audit, id, now } = require('../middleware/auth');

const router = express.Router();

function view(r) {
  return {
    id: r.id, type: r.type, level: r.level, title: r.title, body: r.body,
    entityType: r.entity_type, entityId: r.entity_id,
    read: !!r.read_at, readAt: r.read_at, createdAt: r.created_at
  };
}

router.get('/notifications', authRequired, (req, res) => {
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
  const unread = req.query.unread === '1';
  const rows = db.get().prepare(`SELECT * FROM notifications WHERE user_id = ? ${unread ? 'AND read_at IS NULL' : ''} ORDER BY created_at DESC LIMIT ${limit}`).all(req.user.id);
  const count = db.get().prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(req.user.id);
  res.json({ ok: true, data: { items: rows.map(view), unread: Number(count.n) } });
});

router.post('/notifications/:id/read', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '通知不存在' });
  if (!row.read_at) db.get().prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(now(), row.id);
  res.json({ ok: true, data: { id: row.id, read: true } });
});

router.post('/notifications/read-all', authRequired, (req, res) => {
  db.get().prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(now(), req.user.id);
  res.json({ ok: true, data: { read: true } });
});

router.post('/push-tokens', authRequired, (req, res) => {
  const { token, platform } = req.body || {};
  if (!token || typeof token !== 'string' || token.length < 10) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '推送 token 无效' });
  }
  const existing = db.get().prepare('SELECT * FROM push_tokens WHERE token = ?').get(token);
  if (existing) {
    db.get().prepare('UPDATE push_tokens SET user_id = ?, platform = ?, last_seen_at = ?, revoked_at = NULL WHERE id = ?')
      .run(req.user.id, platform || existing.platform || 'unknown', now(), existing.id);
  } else {
    db.get().prepare('INSERT INTO push_tokens (id,user_id,token,platform,created_at,last_seen_at) VALUES (?,?,?,?,?,?)')
      .run(id('push'), req.user.id, token, platform || 'unknown', now(), now());
  }
  res.status(201).json({ ok: true, data: { registered: true } });
});

router.delete('/push-tokens', authRequired, (req, res) => {
  const token = (req.body || {}).token || req.query.token;
  if (token) {
    db.get().prepare('UPDATE push_tokens SET revoked_at = ? WHERE token = ? AND user_id = ?').run(now(), token, req.user.id);
  }
  res.json({ ok: true, data: { revoked: true } });
});

module.exports = router;
