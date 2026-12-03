'use strict';
/* 管理后台：培训期次、报名名单、公告与急救题库。 */
const express = require('express');
const db = require('../db');
const security = require('../security');
const { authRequired, canPlace, audit, id, now } = require('../middleware/auth');

const router = express.Router();

function json(v, fallback) {
  if (v === undefined || v === null || v === '') return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return fallback; }
}
function placeName(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}
function sessionRow(s) {
  const used = db.get().prepare("SELECT COUNT(*) AS n FROM training_enrollments WHERE session_id = ? AND status <> 'cancelled'").get(s.id);
  const done = db.get().prepare("SELECT COUNT(*) AS n FROM training_enrollments WHERE session_id = ? AND status = 'completed'").get(s.id);
  return {
    id: s.id, placeId: s.place_id, place: s.place_id ? placeName(s.place_id) : '全平台',
    title: s.title, category: s.category, description: s.description, teacher: s.teacher, location: s.location,
    startsAt: s.starts_at, endsAt: s.ends_at, signupDeadline: s.signup_deadline,
    quota: s.quota, enrolled: Number(used.n) || 0, completed: Number(done.n) || 0,
    status: s.status, createdAt: s.created_at
  };
}

/* ---------------- 培训期次 ---------------- */
router.get('/training/sessions', authRequired, security.requirePermission('training.view'), (req, res) => {
  let rows = db.get().prepare('SELECT * FROM training_sessions ORDER BY starts_at DESC').all()
    .filter((s) => !s.place_id || canPlace(req.user, s.place_id));
  if (req.query.placeId) rows = rows.filter((s) => s.place_id === req.query.placeId);
  if (req.query.status) rows = rows.filter((s) => s.status === req.query.status);
  res.json({ ok: true, data: { items: rows.map(sessionRow) } });
});

router.post('/training/sessions', authRequired, security.requirePermission('training.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写培训名称' });
  if (b.placeId && !canPlace(req.user, b.placeId)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区创建培训' });
  }
  const sid = id('tr');
  db.get().prepare(`INSERT INTO training_sessions
    (id,place_id,title,category,description,teacher,location,starts_at,ends_at,signup_deadline,quota,status,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(sid, b.placeId || null, b.title, b.category || '基础急救', b.description || '', b.teacher || '',
      b.location || '', b.startsAt || null, b.endsAt || null, b.signupDeadline || null,
      Math.max(1, Number(b.quota) || 30), b.status || 'open', now());
  audit(req.user.id, 'training.create', 'training_session', sid, b.placeId || null, { title: b.title });
  res.status(201).json({ ok: true, data: { id: sid } });
});

router.put('/training/sessions/:id', authRequired, security.requirePermission('training.manage'), (req, res) => {
  const s = db.get().prepare('SELECT * FROM training_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '培训期次不存在' });
  if (s.place_id && !canPlace(req.user, s.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该培训' });
  }
  const b = req.body || {};
  if (b.placeId && !canPlace(req.user, b.placeId)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权调整到该辖区' });
  }
  db.get().prepare(`UPDATE training_sessions SET place_id=?, title=?, category=?, description=?, teacher=?, location=?,
    starts_at=?, ends_at=?, signup_deadline=?, quota=?, status=? WHERE id=?`)
    .run(b.placeId === undefined ? s.place_id : (b.placeId || null), b.title || s.title,
      b.category === undefined ? s.category : b.category,
      b.description === undefined ? s.description : b.description,
      b.teacher === undefined ? s.teacher : b.teacher,
      b.location === undefined ? s.location : b.location,
      b.startsAt === undefined ? s.starts_at : b.startsAt,
      b.endsAt === undefined ? s.ends_at : b.endsAt,
      b.signupDeadline === undefined ? s.signup_deadline : b.signupDeadline,
      b.quota === undefined ? s.quota : Math.max(1, Number(b.quota) || s.quota),
      b.status || s.status, s.id);
  audit(req.user.id, 'training.update', 'training_session', s.id, s.place_id, {});
  res.json({ ok: true, data: { id: s.id } });
});

router.delete('/training/sessions/:id', authRequired, security.requirePermission('training.manage'), (req, res) => {
  const s = db.get().prepare('SELECT * FROM training_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '培训期次不存在' });
  if (s.place_id && !canPlace(req.user, s.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该培训' });
  }
  db.get().prepare('DELETE FROM training_enrollments WHERE session_id = ?').run(s.id);
  db.get().prepare('DELETE FROM training_sessions WHERE id = ?').run(s.id);
  audit(req.user.id, 'training.delete', 'training_session', s.id, s.place_id, { title: s.title });
  res.json({ ok: true, data: { deleted: true } });
});

router.get('/training/sessions/:id/enrollments', authRequired, security.requirePermission('training.view'), (req, res) => {
  const s = db.get().prepare('SELECT * FROM training_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '培训期次不存在' });
  if (s.place_id && !canPlace(req.user, s.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该培训' });
  }
  const rows = db.get().prepare(`SELECT e.*, u.name, u.phone, u.email FROM training_enrollments e
    JOIN users u ON u.id = e.user_id WHERE e.session_id = ? ORDER BY e.enrolled_at ASC`).all(s.id);
  res.json({
    ok: true,
    data: {
      items: rows.map((r) => ({
        id: r.id, userId: r.user_id, name: r.name, phone: r.phone, email: r.email,
        status: r.status, enrolledAt: r.enrolled_at, completedAt: r.completed_at
      }))
    }
  });
});

router.post('/training/enrollments/:id/complete', authRequired, security.requirePermission('training.manage'), (req, res) => {
  const e = db.get().prepare('SELECT * FROM training_enrollments WHERE id = ?').get(req.params.id);
  if (!e) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '报名记录不存在' });
  const s = db.get().prepare('SELECT * FROM training_sessions WHERE id = ?').get(e.session_id);
  if (s && s.place_id && !canPlace(req.user, s.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该培训' });
  }
  db.get().prepare("UPDATE training_enrollments SET status='completed', completed_at=? WHERE id=?").run(now(), e.id);
  audit(req.user.id, 'training.complete', 'training_enrollment', e.id, s ? s.place_id : null, {});
  res.json({ ok: true, data: { id: e.id, status: 'completed' } });
});

/* ---------------- 公告 ---------------- */
router.get('/announcements', authRequired, security.requirePermission('announcement.manage'), (req, res) => {
  const rows = db.get().prepare('SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC').all()
    .filter((a) => !a.place_id || canPlace(req.user, a.place_id));
  res.json({
    ok: true,
    data: {
      items: rows.map((a) => ({
        id: a.id, title: a.title, body: a.body, level: a.level, pinned: !!a.pinned,
        placeId: a.place_id, place: a.place_id ? placeName(a.place_id) : '全平台',
        expiresAt: a.expires_at, createdAt: a.created_at
      }))
    }
  });
});

router.post('/announcements', authRequired, security.requirePermission('announcement.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写公告标题' });
  if (b.placeId && !canPlace(req.user, b.placeId)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区发布公告' });
  }
  const aid = id('an');
  db.get().prepare('INSERT INTO announcements (id,place_id,title,body,level,pinned,expires_at,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(aid, b.placeId || null, b.title, b.body || '', b.level || 'info', b.pinned ? 1 : 0, b.expiresAt || null, now());
  audit(req.user.id, 'announcement.create', 'announcement', aid, b.placeId || null, { title: b.title });
  res.status(201).json({ ok: true, data: { id: aid } });
});

router.put('/announcements/:id', authRequired, security.requirePermission('announcement.manage'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '公告不存在' });
  if (a.place_id && !canPlace(req.user, a.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该公告' });
  }
  const b = req.body || {};
  db.get().prepare('UPDATE announcements SET title=?, body=?, level=?, pinned=?, expires_at=? WHERE id=?')
    .run(b.title || a.title, b.body === undefined ? a.body : b.body, b.level || a.level,
      b.pinned === undefined ? a.pinned : (b.pinned ? 1 : 0),
      b.expiresAt === undefined ? a.expires_at : b.expiresAt, a.id);
  audit(req.user.id, 'announcement.update', 'announcement', a.id, a.place_id, {});
  res.json({ ok: true, data: { id: a.id } });
});

router.delete('/announcements/:id', authRequired, security.requirePermission('announcement.manage'), (req, res) => {
  const a = db.get().prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '公告不存在' });
  if (a.place_id && !canPlace(req.user, a.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该公告' });
  }
  db.get().prepare('DELETE FROM announcements WHERE id = ?').run(a.id);
  audit(req.user.id, 'announcement.delete', 'announcement', a.id, a.place_id, {});
  res.json({ ok: true, data: { deleted: true } });
});

/* ---------------- 题库与成绩 ---------------- */
router.get('/quiz/questions', authRequired, security.requirePermission('quiz.view'), (req, res) => {
  const rows = db.get().prepare('SELECT * FROM quiz_questions ORDER BY category, id').all();
  res.json({
    ok: true,
    data: {
      items: rows.map((q) => ({
        id: q.id, category: q.category, question: q.question, options: json(q.options_json, []),
        answerIndex: q.answer_index, explanation: q.explanation
      }))
    }
  });
});

router.post('/quiz/questions', authRequired, security.requirePermission('quiz.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.question || !Array.isArray(b.options) || b.options.length < 2) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写题干与至少两个选项' });
  }
  const answerIndex = Number(b.answerIndex);
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= b.options.length) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请选择正确答案' });
  }
  const qid = id('q');
  db.get().prepare('INSERT INTO quiz_questions (id,category,question,options_json,answer_index,explanation,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(qid, b.category || '基础急救', b.question, JSON.stringify(b.options), answerIndex, b.explanation || '', now());
  audit(req.user.id, 'quiz.create', 'quiz_question', qid, null, { question: b.question });
  res.status(201).json({ ok: true, data: { id: qid } });
});

router.put('/quiz/questions/:id', authRequired, security.requirePermission('quiz.manage'), (req, res) => {
  const q = db.get().prepare('SELECT * FROM quiz_questions WHERE id = ?').get(req.params.id);
  if (!q) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '题目不存在' });
  const b = req.body || {};
  const options = Array.isArray(b.options) ? b.options : json(q.options_json, []);
  const answerIndex = b.answerIndex === undefined ? q.answer_index : Number(b.answerIndex);
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '正确答案超出选项范围' });
  }
  db.get().prepare('UPDATE quiz_questions SET category=?, question=?, options_json=?, answer_index=?, explanation=? WHERE id=?')
    .run(b.category === undefined ? q.category : b.category, b.question || q.question, JSON.stringify(options),
      answerIndex, b.explanation === undefined ? q.explanation : b.explanation, q.id);
  audit(req.user.id, 'quiz.update', 'quiz_question', q.id, null, {});
  res.json({ ok: true, data: { id: q.id } });
});

router.delete('/quiz/questions/:id', authRequired, security.requirePermission('quiz.manage'), (req, res) => {
  const q = db.get().prepare('SELECT * FROM quiz_questions WHERE id = ?').get(req.params.id);
  if (!q) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '题目不存在' });
  db.get().prepare('DELETE FROM quiz_questions WHERE id = ?').run(q.id);
  audit(req.user.id, 'quiz.delete', 'quiz_question', q.id, null, {});
  res.json({ ok: true, data: { deleted: true } });
});

router.get('/quiz/attempts', authRequired, security.requirePermission('quiz.view'), (req, res) => {
  const rows = db.get().prepare(`SELECT a.*, u.name, u.phone FROM quiz_attempts a
    JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 200`).all();
  res.json({
    ok: true,
    data: {
      items: rows.map((r) => ({
        id: r.id, userId: r.user_id, name: r.name, phone: r.phone,
        score: r.score, total: r.total, passed: !!r.passed, createdAt: r.created_at
      }))
    }
  });
});

module.exports = router;
