'use strict';
/* 面向 App 的培训报名、急救考核、急救助手、公告与首页摘要。 */
const express = require('express');
const db = require('../db');
const firstaid = require('../content/firstaid');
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
function enrolledCount(sessionId) {
  const r = db.get().prepare("SELECT COUNT(*) AS n FROM training_enrollments WHERE session_id = ? AND status <> 'cancelled'").get(sessionId);
  return Number(r && r.n) || 0;
}

/* ---------------- 公告 ---------------- */
router.get('/announcements', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 50').all()
    .filter((a) => !a.place_id || canPlace(req.user, a.place_id))
    .filter((a) => !a.expires_at || a.expires_at >= now());
  res.json({
    ok: true,
    data: {
      items: rows.map((a) => ({
        id: a.id, title: a.title, body: a.body, level: a.level, pinned: !!a.pinned,
        placeId: a.place_id, place: a.place_id ? placeName(a.place_id) : '全平台', createdAt: a.created_at
      }))
    }
  });
});

/* ---------------- 首页摘要 ---------------- */
router.get('/home/summary', authRequired, (req, res) => {
  const aeds = db.get().prepare('SELECT * FROM aeds').all().filter((a) => canPlace(req.user, a.place_id));
  const vols = db.get().prepare('SELECT * FROM volunteers').all().filter((v) => canPlace(req.user, v.place_id));
  const incidents = db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC LIMIT 500').all()
    .filter((i) => canPlace(req.user, i.place_id));
  const samples = incidents.filter((i) => i.dispatched_at).slice(0, 100)
    .map((i) => (new Date(i.dispatched_at) - new Date(i.created_at)) / 60000)
    .filter((n) => Number.isFinite(n) && n >= 0);
  const avgResponse = samples.length ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length * 10) / 10 : 0;
  const openTraining = db.get().prepare("SELECT * FROM training_sessions WHERE status = 'open'").all()
    .filter((t) => !t.place_id || canPlace(req.user, t.place_id));
  const unread = db.get().prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(req.user.id);
  const myEnroll = db.get().prepare('SELECT COUNT(*) AS n FROM training_enrollments WHERE user_id = ?').get(req.user.id);

  res.json({
    ok: true,
    data: {
      aedTotal: aeds.length,
      aedNormal: aeds.filter((a) => a.status === 'normal').length,
      volunteerTotal: vols.length,
      volunteerOnline: vols.filter((v) => v.status === 'online').length,
      certifiedVolunteers: vols.filter((v) => !v.pending && v.status !== 'rejected').length,
      avgResponseMinutes: avgResponse,
      incidentTotal: incidents.length,
      trainingOpen: openTraining.length,
      myEnrollments: Number(myEnroll && myEnroll.n) || 0,
      unread: Number(unread && unread.n) || 0
    }
  });
});

/* ---------------- 培训报名 ---------------- */
function sessionView(s, userId) {
  const mine = userId
    ? db.get().prepare('SELECT * FROM training_enrollments WHERE session_id = ? AND user_id = ?').get(s.id, userId)
    : null;
  const used = enrolledCount(s.id);
  return {
    id: s.id, placeId: s.place_id, place: s.place_id ? placeName(s.place_id) : '全平台',
    title: s.title, category: s.category, description: s.description, teacher: s.teacher, location: s.location,
    startsAt: s.starts_at, endsAt: s.ends_at, signupDeadline: s.signup_deadline,
    quota: s.quota, enrolled: used, remaining: Math.max(0, s.quota - used), status: s.status,
    mine: mine && mine.status !== 'cancelled' ? { id: mine.id, status: mine.status, enrolledAt: mine.enrolled_at } : null
  };
}

router.get('/training/sessions', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM training_sessions ORDER BY starts_at ASC').all()
    .filter((s) => !s.place_id || canPlace(req.user, s.place_id));
  res.json({ ok: true, data: { items: rows.map((s) => sessionView(s, req.user.id)) } });
});

router.get('/training/my', authRequired, (req, res) => {
  const rows = db.get().prepare(`SELECT e.*, s.title, s.category, s.starts_at, s.ends_at, s.location, s.teacher, s.place_id
    FROM training_enrollments e JOIN training_sessions s ON s.id = e.session_id
    WHERE e.user_id = ? ORDER BY s.starts_at DESC`).all(req.user.id);
  res.json({
    ok: true,
    data: {
      items: rows.map((r) => ({
        id: r.id, sessionId: r.session_id, title: r.title, category: r.category,
        startsAt: r.starts_at, endsAt: r.ends_at, location: r.location, teacher: r.teacher,
        place: r.place_id ? placeName(r.place_id) : '全平台', status: r.status,
        enrolledAt: r.enrolled_at, completedAt: r.completed_at
      }))
    }
  });
});

router.post('/training/sessions/:id/enroll', authRequired, (req, res) => {
  const s = db.get().prepare('SELECT * FROM training_sessions WHERE id = ?').get(req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '培训期次不存在' });
  if (s.place_id && !canPlace(req.user, s.place_id)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权报名该辖区培训' });
  }
  if (s.status !== 'open') return res.status(409).json({ ok: false, code: 'SESSION_CLOSED', message: '该期培训已结束报名' });
  if (s.signup_deadline && s.signup_deadline < now()) {
    return res.status(409).json({ ok: false, code: 'SIGNUP_CLOSED', message: '报名已截止' });
  }
  const existing = db.get().prepare('SELECT * FROM training_enrollments WHERE session_id = ? AND user_id = ?').get(s.id, req.user.id);
  if (existing && existing.status !== 'cancelled') {
    return res.status(409).json({ ok: false, code: 'ALREADY_ENROLLED', message: '你已报名该期培训' });
  }
  if (enrolledCount(s.id) >= s.quota) {
    return res.status(409).json({ ok: false, code: 'QUOTA_FULL', message: '名额已满' });
  }
  if (existing) {
    db.get().prepare("UPDATE training_enrollments SET status='enrolled', enrolled_at=?, completed_at=NULL WHERE id=?")
      .run(now(), existing.id);
  } else {
    db.get().prepare('INSERT INTO training_enrollments (id,session_id,user_id,status,enrolled_at) VALUES (?,?,?,?,?)')
      .run(id('enr'), s.id, req.user.id, 'enrolled', now());
  }
  audit(req.user.id, 'training.enroll', 'training_session', s.id, s.place_id, {});
  res.status(201).json({ ok: true, data: sessionView(s, req.user.id) });
});

router.post('/training/sessions/:id/cancel', authRequired, (req, res) => {
  const e = db.get().prepare('SELECT * FROM training_enrollments WHERE session_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!e || e.status === 'cancelled') return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '未找到报名记录' });
  if (e.status === 'completed') return res.status(409).json({ ok: false, code: 'COMPLETED', message: '已结业，无法取消' });
  db.get().prepare("UPDATE training_enrollments SET status='cancelled' WHERE id=?").run(e.id);
  const s = db.get().prepare('SELECT * FROM training_sessions WHERE id = ?').get(req.params.id);
  audit(req.user.id, 'training.cancel', 'training_session', req.params.id, s ? s.place_id : null, {});
  res.json({ ok: true, data: s ? sessionView(s, req.user.id) : { cancelled: true } });
});

/* ---------------- 急救考核 ---------------- */
router.get('/quiz/questions', authRequired, (req, res) => {
  const limit = Math.max(1, Math.min(30, Number(req.query.limit) || 10));
  let rows = db.get().prepare('SELECT * FROM quiz_questions').all();
  if (req.query.category) rows = rows.filter((q) => q.category === req.query.category);
  for (let i = rows.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = rows[i]; rows[i] = rows[j]; rows[j] = t;
  }
  rows = rows.slice(0, limit);
  res.json({
    ok: true,
    data: {
      items: rows.map((q) => ({
        id: q.id, category: q.category, question: q.question, options: json(q.options_json, [])
      }))
    }
  });
});

router.post('/quiz/attempts', authRequired, (req, res) => {
  const answers = Array.isArray((req.body || {}).answers) ? req.body.answers : [];
  if (!answers.length) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请提交答题结果' });
  const detail = [];
  let score = 0;
  answers.forEach((a) => {
    const q = db.get().prepare('SELECT * FROM quiz_questions WHERE id = ?').get(a.questionId);
    if (!q) return;
    const chosen = Number(a.index);
    const correct = chosen === Number(q.answer_index);
    if (correct) score += 1;
    detail.push({
      questionId: q.id, question: q.question, options: json(q.options_json, []),
      chosen: Number.isFinite(chosen) ? chosen : null,
      answer: Number(q.answer_index), correct, explanation: q.explanation
    });
  });
  const total = detail.length;
  const passed = total > 0 && score / total >= 0.8;
  const attemptId = id('quiz');
  db.get().prepare('INSERT INTO quiz_attempts (id,user_id,score,total,passed,detail_json,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(attemptId, req.user.id, score, total, passed ? 1 : 0, JSON.stringify(detail), now());
  audit(req.user.id, 'quiz.submit', 'quiz_attempt', attemptId, null, { score, total });
  res.status(201).json({ ok: true, data: { id: attemptId, score, total, passed, detail, createdAt: now() } });
});

router.get('/quiz/attempts/mine', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20').all(req.user.id);
  res.json({
    ok: true,
    data: {
      items: rows.map((r) => ({ id: r.id, score: r.score, total: r.total, passed: !!r.passed, createdAt: r.created_at }))
    }
  });
});

/* ---------------- 急救助手 ---------------- */
router.get('/assistant/scenarios', authRequired, (req, res) => {
  res.json({ ok: true, data: { items: firstaid.SUGGESTIONS } });
});

router.post('/assistant/ask', authRequired, (req, res) => {
  const question = String((req.body || {}).question || '').trim();
  if (!question) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请输入问题' });
  if (question.length > 300) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '问题过长' });
  const reply = firstaid.ask(question);
  try {
    db.get().prepare('INSERT INTO assistant_logs (id,user_id,question,matched,created_at) VALUES (?,?,?,?,?)')
      .run(id('ask'), req.user.id, question.slice(0, 300), reply.matched || null, now());
  } catch (e) { /* 记录失败不影响回答 */ }
  res.json({ ok: true, data: Object.assign({ question }, reply) });
});

router.get('/assistant/scenarios/:id', authRequired, (req, res) => {
  const s = firstaid.SCENARIOS.find((x) => x.id === req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '未找到该场景' });
  res.json({ ok: true, data: { id: s.id, icon: s.icon, title: s.title, category: s.category, summary: s.summary, steps: s.steps, warning: s.warning, suggestions: firstaid.SUGGESTIONS.filter((x) => x.id !== s.id) } });
});

module.exports = router;
