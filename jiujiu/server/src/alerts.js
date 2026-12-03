'use strict';
/* 求救分级通知：
 * 1. 呼救创建时立即通知事发地 500 米内的救护员与辖区管理员；
 * 2. 15 秒内无人响应，自动扩大到 2000 米范围再次通知。
 * 响应指救护员/管理员在 App 或后台明确接警（incident_responses），
 * 系统自动派车不计入人工响应。 */
const crypto = require('crypto');
const db = require('./db');
const notify = require('./notify');
const security = require('./security');
const events = require('./events');

function now() { return new Date().toISOString(); }
function id(prefix) { return prefix + '_' + crypto.randomBytes(8).toString('hex'); }

function haversineKm(aLat, aLng, bLat, bLng) {
  const R = 6371;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLng = (bLng - aLng) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function validCoord(lat, lng) {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) &&
    !(Math.abs(lat) < 1e-6 && Math.abs(lng) < 1e-6);
}

function addEvent(incidentId, type, actorId, payload) {
  const seq = db.get().prepare('SELECT COALESCE(MAX(seq),0)+1 AS n FROM dispatch_events WHERE incident_id = ?').get(incidentId).n;
  db.get().prepare('INSERT INTO dispatch_events (id,incident_id,seq,type,actor_id,payload_json,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id('evt'), incidentId, seq, type, actorId || null, JSON.stringify(payload || {}), now());
}

function placeName(placeId) {
  const p = db.get().prepare('SELECT name FROM places WHERE id = ?').get(placeId);
  return p ? p.name : '';
}

/* 半径内的救护员；没有上报定位的救护员按同辖区兜底，保证不会漏报。 */
function volunteerTargets(incident, radiusM, excludeUserIds) {
  const exclude = new Set(excludeUserIds || []);
  const rows = db.get().prepare(`SELECT v.id, v.user_id, v.place_id, v.lat, v.lng, v.level, u.name
    FROM volunteers v JOIN users u ON u.id = v.user_id
    WHERE v.pending = 0 AND v.status <> 'rejected' AND u.disabled_at IS NULL`).all();
  return rows.filter((v) => {
    if (!v.user_id || v.user_id === incident.reporter_id) return false;
    if (exclude.has(v.user_id)) return false;
    if (validCoord(v.lat, v.lng) && validCoord(incident.lat, incident.lng)) {
      return haversineKm(incident.lat, incident.lng, v.lat, v.lng) * 1000 <= radiusM;
    }
    return v.place_id === incident.place_id;
  });
}

/* 辖区内有接警/查看权限的管理人员 */
function adminTargets(incident) {
  try {
    const staff = security.usersWithPermission(null, ['incident.view', 'incident.dispatch']);
    return staff.filter((u) => u.id !== incident.reporter_id && notify.placeVisible(u, incident.place_id));
  } catch (e) {
    return [];
  }
}

function fanout(incident, radiusM, phase, excludeUserIds) {
  const vols = volunteerTargets(incident, radiusM, excludeUserIds);
  const admins = adminTargets(incident);
  const place = placeName(incident.place_id);
  const symptoms = JSON.parse(incident.symptoms_json || '[]').join('、') || '紧急求助';
  const wide = phase === 2;

  const title = wide ? '求救升级 · 2 公里内' : '附近求救 · 500 米内';
  const body = wide
    ? '事件 ' + incident.public_no + ' 在 15 秒内无人响应，' + place + ' 附近救护员请尽快前往协助。'
    : place + ' · ' + symptoms + ' · 事件 ' + incident.public_no + '，请附近救护员尽快前往协助。';

  const volIds = vols.map((v) => v.user_id);
  const adminIds = admins.map((u) => u.id);
  const all = Array.from(new Set([...volIds, ...adminIds]));
  let created = [];
  if (all.length) {
    created = notify.notifyUsers(all, {
      type: wide ? 'incident.alert.wide' : 'incident.alert',
      level: 'critical', title, body,
      entityType: 'incident', entityId: incident.id, placeId: incident.place_id
    });
  }
  addEvent(incident.id, wide ? 'alert_escalated' : 'alerted', null, {
    phase: wide ? 2000 : 500, volunteers: volIds.length, admins: adminIds.length, notified: created.length
  });
  try {
    events.publish('incident.alert', incident.place_id, {
      incidentId: incident.id, phase: wide ? 2000 : 500, volunteers: volIds.length, admins: adminIds.length
    });
  } catch (e) { /* SSE 失败不影响通知 */ }
  return { userIds: all, volunteers: volIds.length, admins: adminIds.length, notified: created.length };
}

/* 呼救创建时调用：立即 500 米通知，并登记 15 秒后的 2000 米升级任务。 */
function onIncidentCreated(incident) {
  const first = fanout(incident, 500, 1, []);
  const dueAt = new Date(Date.now() + 15000).toISOString();
  db.get().prepare(`INSERT INTO incident_alert_jobs (id,incident_id,phase,radius_m,due_at,status,notified_json,created_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(id('alj'), incident.id, 2000, 2000, dueAt, 'pending', JSON.stringify(first.userIds), now());
  return first;
}

/* 有人响应：登记响应、标记首位响应人，终止升级并告知其他已收到告警的人。 */
function recordResponse(incidentId, user, kind, note) {
  const exist = db.get().prepare('SELECT id FROM incident_responses WHERE incident_id = ? AND user_id = ?').get(incidentId, user.id);
  if (exist) return false;
  const inc = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId);
  if (!inc) return false;
  db.get().prepare('INSERT INTO incident_responses (id,incident_id,user_id,kind,note,created_at) VALUES (?,?,?,?,?,?)')
    .run(id('rsp'), incidentId, user.id, kind || 'volunteer', note || '', now());
  const first = !inc.responder_id;
  if (first) {
    db.get().prepare('UPDATE incidents SET responder_id = ?, responder_at = ?, version = version + 1 WHERE id = ?')
      .run(user.id, now(), incidentId);
  }
  db.get().prepare("UPDATE incident_alert_jobs SET status='done' WHERE incident_id = ? AND status='pending'").run(incidentId);

  try {
    const alerted = db.get().prepare(`SELECT DISTINCT user_id FROM notifications
      WHERE entity_type = 'incident' AND entity_id = ? AND type IN ('incident.alert','incident.alert.wide')`).all(incidentId);
    const admins = adminTargets(inc);
    const targets = Array.from(new Set([...alerted.map((r) => r.user_id), ...admins.map((u) => u.id)]))
      .filter((uid) => uid !== user.id);
    if (targets.length) {
      notify.notifyUsers(targets, {
        type: 'incident.taken', level: 'info',
        title: first ? '已有救护员响应' : '又有救护员响应',
        body: user.name + '（' + (kind === 'admin' ? '辖区管理员' : '救护员') + '）已响应事件 ' + inc.public_no + '，无需重复前往。',
        entityType: 'incident', entityId: incidentId, placeId: inc.place_id
      });
    }
  } catch (e) { /* 通知失败不影响响应 */ }
  return true;
}

/* 无法前往：不影响升级任务，仅告知辖区管理员。 */
function recordDecline(incidentId, user, reason) {
  const inc = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId);
  if (!inc) return false;
  const exist = db.get().prepare('SELECT id FROM incident_declines WHERE incident_id = ? AND user_id = ?').get(incidentId, user.id);
  if (exist) return false;
  db.get().prepare('INSERT INTO incident_declines (id,incident_id,user_id,reason,created_at) VALUES (?,?,?,?,?)')
    .run(id('dcl'), incidentId, user.id, reason || '', now());
  addEvent(incidentId, 'declined', user.id, { name: user.name, reason: reason || '' });
  try {
    const targets = adminTargets(inc).map((u) => u.id);
    if (targets.length) {
      notify.notifyUsers(targets, {
        type: 'incident.declined', level: 'warning', title: '救护员无法前往',
        body: user.name + ' 对事件 ' + inc.public_no + ' 反馈无法前往' + (reason ? '：' + reason : ''),
        entityType: 'incident', entityId: incidentId, placeId: inc.place_id
      });
    }
  } catch (e) { /* ignore */ }
  return true;
}

function declinesOf(incidentId) {
  return db.get().prepare(`SELECT d.*, u.name FROM incident_declines d JOIN users u ON u.id = d.user_id
    WHERE d.incident_id = ? ORDER BY d.created_at ASC`).all(incidentId);
}

/* 管理员主动派车/指派志愿者也视为已响应，停止升级。 */
function markHandled(incidentId) {
  db.get().prepare("UPDATE incident_alert_jobs SET status='done' WHERE incident_id = ? AND status='pending'").run(incidentId);
}

function responsesOf(incidentId) {
  return db.get().prepare(`SELECT r.*, u.name FROM incident_responses r JOIN users u ON u.id = r.user_id
    WHERE r.incident_id = ? ORDER BY r.created_at ASC`).all(incidentId);
}

function sweep() {
  const due = db.get().prepare("SELECT * FROM incident_alert_jobs WHERE status='pending' AND due_at <= ?").all(now());
  due.forEach((job) => {
    try {
      const inc = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(job.incident_id);
      if (!inc || ['closed', 'cancelled'].includes(inc.status)) {
        db.get().prepare("UPDATE incident_alert_jobs SET status='skipped' WHERE id=?").run(job.id);
        return;
      }
      const responded = db.get().prepare('SELECT COUNT(*) AS n FROM incident_responses WHERE incident_id = ?').get(job.incident_id);
      if (Number(responded.n) > 0) {
        db.get().prepare("UPDATE incident_alert_jobs SET status='skipped' WHERE id=?").run(job.id);
        return;
      }
      const already = JSON.parse(job.notified_json || '[]');
      fanout(inc, job.radius_m || 2000, 2, already);
      db.get().prepare("UPDATE incident_alert_jobs SET status='done' WHERE id=?").run(job.id);
    } catch (e) {
      console.error('[alert] escalate failed', e && e.message);
      try { db.get().prepare("UPDATE incident_alert_jobs SET status='failed' WHERE id=?").run(job.id); } catch (err) { /* ignore */ }
    }
  });
}

let sweepTimer = null;
function startSweeper() {
  if (sweepTimer || process.env.DISABLE_ALERT_SWEEP === '1') return;
  sweepTimer = setInterval(() => {
    try { sweep(); } catch (e) { console.error('[alert] sweep error', e && e.message); }
  }, 5000);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();
}

module.exports = {
  onIncidentCreated, recordResponse, recordDecline, markHandled, responsesOf, declinesOf,
  sweep, startSweeper, fanout, haversineKm, validCoord
};
