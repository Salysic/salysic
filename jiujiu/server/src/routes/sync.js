'use strict';
const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { authRequired, audit, id, now, idempotency, canPlace } = require('../middleware/auth');
const events = require('../events');

const router = express.Router();

function hash(v) { return crypto.createHash('sha256').update(JSON.stringify(v || {})).digest('hex'); }

function applyOp(user, op) {
  const type = op.type;
  const p = op.payload || {};
  if (type === 'consent.accepted') {
    const current = db.get().prepare('SELECT version FROM legal_versions ORDER BY published_at DESC LIMIT 1').get();
    if (!current || p.version !== current.version) return { status: 'conflict', code: 'LEGAL_VERSION_MISMATCH' };
    db.get().prepare('INSERT INTO consents (id,user_id,version,scope_json,agreed_at) VALUES (?,?,?,?,?)')
      .run(id('cons'), user.id, p.version, JSON.stringify(p.scope || ['location', 'health', 'contacts']), p.ts || now());
    return { status: 'applied' };
  }
  if (type === 'volunteer.task.accepted') {
    const v = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(user.id);
    const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(p.taskId);
    if (!v || !t) return { status: 'rejected', code: 'NOT_FOUND' };
    if (t.place_id !== v.place_id || !canPlace(user, t.place_id)) return { status: 'rejected', code: 'FORBIDDEN_SCOPE' };
    const exist = db.get().prepare('SELECT id FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(t.id, v.id);
    if (exist) return { status: 'applied', code: 'ALREADY_ACCEPTED' };
    db.get().prepare('INSERT INTO task_assignments (id,task_id,volunteer_id,status,accepted_at) VALUES (?,?,?,?,?)').run(id('ta'), t.id, v.id, 'accepted', now());
    return { status: 'applied' };
  }
  if (type === 'volunteer.task.completed') {
    const v = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(user.id);
    const t = db.get().prepare('SELECT * FROM tasks WHERE id = ?').get(p.taskId);
    if (!v || !t) return { status: 'rejected', code: 'NOT_FOUND' };
    if (t.place_id !== v.place_id || !canPlace(user, t.place_id)) return { status: 'rejected', code: 'FORBIDDEN_SCOPE' };
    let a = db.get().prepare('SELECT * FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(t.id, v.id);
    if (!a) {
      db.get().prepare('INSERT INTO task_assignments (id,task_id,volunteer_id,status,accepted_at) VALUES (?,?,?,?,?)').run(id('ta'), t.id, v.id, 'checked_in', now());
      a = db.get().prepare('SELECT * FROM task_assignments WHERE task_id = ? AND volunteer_id = ?').get(t.id, v.id);
    }
    if (a.status === 'completed') return { status: 'applied', code: 'ALREADY_COMPLETED' };
    const hours = Number(p.hours) > 0 ? Number(p.hours) : t.hours;
    db.get().prepare('UPDATE task_assignments SET status=?, completed_at=?, hours_actual=? WHERE id=?').run('completed', now(), hours, a.id);
    db.get().prepare('UPDATE volunteers SET hours_total = hours_total + ? WHERE id = ?').run(hours, v.id);
    const doneCount = db.get().prepare("SELECT COUNT(*) AS n FROM task_assignments WHERE task_id = ? AND status='completed'").get(t.id).n;
    if (doneCount >= t.need_count) db.get().prepare("UPDATE tasks SET status='completed' WHERE id=?").run(t.id);
    events.publish('task.updated', t.place_id, { taskId: t.id, volunteerId: v.id, status: 'completed' });
    return { status: 'applied', hours };
  }
  if (type === 'aed.inspection') {
    const a = db.get().prepare('SELECT * FROM aeds WHERE id = ?').get(p.aedId);
    if (!a) return { status: 'rejected', code: 'NOT_FOUND' };
    if (!canPlace(user, a.place_id)) return { status: 'rejected', code: 'FORBIDDEN_SCOPE' };
    const v = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(user.id);
    const result = p.result === 'fault' ? 'fault' : 'normal';
    db.get().prepare('INSERT INTO aed_inspections (id,aed_id,volunteer_id,result,items_json,at) VALUES (?,?,?,?,?,?)')
      .run(id('insp'), a.id, v ? v.id : null, result, JSON.stringify(p.items || ['device_present', 'battery_ok', 'electrode_ok', 'access_clear']), p.at || now());
    db.get().prepare('UPDATE aeds SET status=?, last_inspection_at=?, updated_at=? WHERE id=?')
      .run(result === 'fault' ? 'fault' : 'normal', (p.lastCheck || now()).slice(0, 10), now(), a.id);
    return { status: 'applied' };
  }
  if (type === 'health.updated') {
    const row = db.get().prepare('SELECT * FROM health_profiles WHERE user_id = ?').get(user.id);
    if (!row) return { status: 'rejected', code: 'NOT_FOUND' };
    if (p.version && Number(p.version) !== row.version) return { status: 'conflict', code: 'CONFLICT_VERSION', serverVersion: row.version };
    db.get().prepare('UPDATE health_profiles SET name=?,age=?,blood=?,allergy=?,history=?,meds=?,version=version+1,updated_at=? WHERE user_id=?')
      .run(p.name || row.name, p.age || row.age, p.blood || row.blood, p.allergy || row.allergy, p.history || row.history, p.meds || row.meds, now(), user.id);
    return { status: 'applied' };
  }
  return { status: 'rejected', code: 'UNSUPPORTED_OP' };
}

router.post('/sync/batch', authRequired, idempotency, (req, res) => {
  const ops = Array.isArray((req.body || {}).operations) ? req.body.operations : [];
  const results = ops.map((op) => {
    const key = op.id || ('op_' + crypto.randomBytes(6).toString('hex'));
    const payloadHash = hash(op.payload);
    const existing = db.get().prepare('SELECT * FROM sync_ops WHERE idempotency_key = ? AND user_id = ?').get(key, req.user.id);
    if (existing) {
      if (existing.payload_hash !== payloadHash) return { id: key, status: 'rejected', code: 'IDEMPOTENCY_MISMATCH' };
      return Object.assign({ id: key }, JSON.parse(existing.response_json || '{}'));
    }
    let outcome;
    try {
      outcome = applyOp(req.user, op);
    } catch (e) {
      outcome = { status: 'rejected', code: 'INTERNAL', message: e.message };
    }
    db.get().prepare(`INSERT INTO sync_ops (idempotency_key,user_id,op_type,payload_hash,response_json,created_at)
      VALUES (?,?,?,?,?,?)
      ON CONFLICT (idempotency_key,user_id) DO UPDATE SET
        op_type=excluded.op_type, payload_hash=excluded.payload_hash,
        response_json=excluded.response_json, created_at=excluded.created_at`)
      .run(key, req.user.id, op.type || 'unknown', payloadHash, JSON.stringify(outcome), now());
    return Object.assign({ id: key }, outcome);
  });
  audit(req.user.id, 'sync.batch', 'sync', null, null, { count: ops.length });
  res.json({ ok: true, data: { results } });
});

module.exports = router;
