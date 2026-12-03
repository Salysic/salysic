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

/* ---------------- 急救助手（DeepSeek + 本地知识库降级） ---------------- */
const ai = require('../ai');

router.get('/assistant/status', authRequired, (req, res) => {
  res.json({ ok: true, data: ai.publicStatus() });
});

router.get('/assistant/scenarios', authRequired, (req, res) => {
  res.json({ ok: true, data: { items: firstaid.SUGGESTIONS, ai: ai.publicStatus() } });
});

router.post('/assistant/ask', authRequired, async (req, res) => {
  const b = req.body || {};
  const question = String(b.question || '').trim();
  if (!question) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请输入问题' });
  if (question.length > 300) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '问题过长' });

  const history = Array.isArray(b.history) ? b.history.slice(-6) : [];
  let source = 'kb';
  let reply = null;
  if (ai.isEnabled()) {
    reply = await ai.askFirstAid(question, history);
    if (reply) source = 'ai';
  }
  if (!reply) {
    reply = firstaid.ask(question);
  } else {
    const followups = Array.isArray(reply.followups) ? reply.followups : [];
    delete reply.followups;
    reply.suggestions = followups.length
      ? followups.map((t, i) => ({ id: 'fu-' + i, icon: '💬', title: t }))
      : firstaid.SUGGESTIONS.slice(0, 6);
    if (!reply.reply) reply.reply = reply.summary || '请按上面的步骤进行现场处置，并尽快联系 120。';
  }
  try {
    db.get().prepare('INSERT INTO assistant_logs (id,user_id,question,matched,created_at) VALUES (?,?,?,?,?)')
      .run(id('ask'), req.user.id, question.slice(0, 300), reply.matched || null, now());
  } catch (e) { /* 记录失败不影响回答 */ }
  res.json({ ok: true, data: Object.assign({ question, source, aiEnabled: ai.isEnabled() }, reply) });
});

router.get('/assistant/scenarios/:id', authRequired, (req, res) => {
  const s = firstaid.SCENARIOS.find((x) => x.id === req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '未找到该场景' });
  res.json({ ok: true, data: { id: s.id, icon: s.icon, title: s.title, category: s.category, summary: s.summary, steps: s.steps, warning: s.warning, suggestions: firstaid.SUGGESTIONS.filter((x) => x.id !== s.id) } });
});

/* ---------------- AI 情景体验 ---------------- */
function simById(simId) {
  return firstaid.SIMULATIONS.find((s) => s.id === simId);
}
function simList() {
  return firstaid.SIMULATION_LIST;
}
function runView(row) {
  const tpl = simById(row.scenario_id);
  return {
    id: row.id, scenarioId: row.scenario_id,
    scenario: tpl ? firstaid.SIMULATION_LIST.find((s) => s.id === tpl.id) : null,
    status: row.status, score: row.score, createdAt: row.created_at, endedAt: row.ended_at,
    transcript: JSON.parse(row.turns_json || '[]')
  };
}

router.get('/assistant/simulations', authRequired, (req, res) => {
  res.json({ ok: true, data: { items: simList(), ai: ai.publicStatus() } });
});

router.get('/assistant/simulations/runs/mine', authRequired, (req, res) => {
  const rows = db.get().prepare('SELECT * FROM simulation_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10').all(req.user.id);
  res.json({ ok: true, data: { items: rows.map(runView) } });
});

router.get('/assistant/simulations/:id', authRequired, (req, res) => {
  const s = simById(req.params.id);
  if (!s) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '未找到该情景' });
  res.json({
    ok: true,
    data: {
      id: s.id, icon: s.icon, title: s.title, difficulty: s.difficulty, minutes: s.minutes,
      summary: s.summary, scene: s.scene, goal: s.goal, ai: ai.publicStatus()
    }
  });
});

function fallbackTurn(tpl, actionIndex) {
  const script = tpl.script || [];
  const step = script[Math.min(actionIndex, Math.max(0, script.length - 1))];
  const done = actionIndex >= script.length - 1;
  return {
    situation: step.situation,
    feedback: step.feedback ? { verdict: step.verdict || 'good', text: step.feedback } : null,
    options: done ? [] : step.options,
    done,
    score: done ? 82 : null,
    debrief: done ? [
      '判断意识与呼吸永远是第一步，呼救与取 AED 可以同时进行。',
      '任何操作前先确认现场安全，避免施救者受伤。',
      '不轻信偏方，危急情况以拨打 120 和专业救援为准。'
    ] : []
  };
}

router.post('/assistant/simulations/:id/start', authRequired, async (req, res) => {
  const tpl = simById(req.params.id);
  if (!tpl) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '未找到该情景' });
  let turn = null;
  let source = 'kb';
  if (ai.isEnabled()) {
    turn = await ai.simulationTurn(tpl, [], '');
    if (turn) source = 'ai';
  }
  if (!turn) {
    turn = { situation: tpl.opening.situation, feedback: null, options: tpl.opening.options, done: false, score: null, debrief: [] };
  }
  const runId = id('sim');
  const transcript = [{ role: 'coach', text: turn.situation || tpl.opening.situation }];
  db.get().prepare('INSERT INTO simulation_runs (id,user_id,scenario_id,status,score,turns_json,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(runId, req.user.id, tpl.id, 'running', null, JSON.stringify(transcript), now());
  res.status(201).json({
    ok: true,
    data: { runId, source, turn, scenario: firstaid.SIMULATION_LIST.find((s) => s.id === tpl.id) }
  });
});

router.post('/assistant/simulations/:id/turn', authRequired, async (req, res) => {
  const tpl = simById(req.params.id);
  if (!tpl) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '未找到该情景' });
  const b = req.body || {};
  const action = String(b.action || '').trim();
  if (!action) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请输入你的处置动作' });
  if (action.length > 200) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '动作描述过长' });
  const run = db.get().prepare('SELECT * FROM simulation_runs WHERE id = ? AND user_id = ?').get(String(b.runId || ''), req.user.id);
  if (!run) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '演练不存在或已结束' });
  if (run.status !== 'running') return res.status(409).json({ ok: false, code: 'ALREADY_DONE', message: '本次演练已结束' });

  const transcript = JSON.parse(run.turns_json || '[]');
  transcript.push({ role: 'user', text: action });
  const actionIndex = transcript.filter((t) => t.role === 'user').length - 1;

  let turn = null;
  let source = 'kb';
  if (ai.isEnabled()) {
    turn = await ai.simulationTurn(tpl, transcript, action);
    if (turn) source = 'ai';
  }
  if (!turn) {
    turn = fallbackTurn(tpl, Math.max(0, actionIndex));
    source = 'kb';
  }
  if (!turn.situation) turn.situation = '现场情况继续变化，急救人员正在赶来。';
  if (!turn.done && !turn.options.length) {
    turn.options = ['继续按急救流程处置并观察患者反应', '再次检查患者意识与呼吸', '让人催促 120 并准备好接应'];
  }
  if (turn.done) {
    transcript.push({ role: 'coach', text: '演练结束：' + (turn.debrief[0] || '已完成本次情景演练。'), done: true });
  } else {
    transcript.push({ role: 'coach', text: turn.situation });
  }
  if (turn.feedback) transcript.push({ role: 'coach', text: '【点评】' + turn.feedback.text, feedback: turn.feedback.verdict });
  db.get().prepare('UPDATE simulation_runs SET status=?, score=?, turns_json=?, ended_at=? WHERE id=?')
    .run(turn.done ? 'completed' : 'running', turn.done ? turn.score : null, JSON.stringify(transcript), turn.done ? now() : null, run.id);
  res.json({ ok: true, data: { runId: run.id, source, turn } });
});


module.exports = router;
