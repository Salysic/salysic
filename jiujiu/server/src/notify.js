'use strict';
/* 站内通知 + Expo Push 推送。
 * 通知先落库（保证不丢），再异步推送到已注册设备；推送失败只记录 deliver 状态，不影响主流程。 */
const crypto = require('crypto');
const db = require('./db');
const security = require('./security');
const { placeScope } = require('./middleware/auth');

function now() { return new Date().toISOString(); }
function nid(prefix) { return prefix + '_' + crypto.randomBytes(8).toString('hex'); }

function insertNotification(userId, placeId, payload) {
  const notificationId = nid('ntf');
  db.get().prepare(`INSERT INTO notifications (id,user_id,place_id,type,level,title,body,entity_type,entity_id,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(notificationId, userId || null, placeId || null, payload.type, payload.level || 'info',
      payload.title, payload.body || null, payload.entityType || null, payload.entityId || null, now());
  db.get().prepare(`INSERT INTO notification_deliveries (id,notification_id,user_id,channel,status,detail,created_at)
    VALUES (?,?,?,?,?,?,?)`)
    .run(nid('dlv'), notificationId, userId || '', 'inapp', 'stored', null, now());
  return notificationId;
}

function activeTokens(userIds) {
  if (!userIds.length) return [];
  const marks = userIds.map(() => '?').join(',');
  return db.get().prepare(`SELECT * FROM push_tokens WHERE revoked_at IS NULL AND user_id IN (${marks})`).all(...userIds);
}

async function sendExpoPush(notifications) {
  const tokens = activeTokens(Array.from(new Set(notifications.map((n) => n.userId))));
  if (!tokens.length) return;
  const byUser = new Map();
  notifications.forEach((n) => {
    if (!byUser.has(n.userId)) byUser.set(n.userId, n);
  });
  const rows = tokens.filter((t) => byUser.has(t.user_id));
  if (!rows.length) return;
  const messages = rows.map((t) => {
    const n = byUser.get(t.user_id);
    return {
      to: t.token,
      title: n.title,
      body: n.body || '',
      data: { notificationId: n.id, type: n.type, entityType: n.entityType || null, entityId: n.entityId || null },
      sound: n.level === 'critical' ? 'default' : null,
      priority: n.level === 'critical' ? 'high' : 'default',
      channelId: n.level === 'critical' ? 'emergency' : 'default'
    };
  });
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST', headers, body: JSON.stringify(messages), signal: controller.signal
    });
    const json = await res.json().catch(() => null);
    const tickets = json && Array.isArray(json.data) ? json.data : [];
    rows.forEach((t, i) => {
      const ticket = tickets[i] || {};
      const status = ticket.status === 'ok' ? 'sent' : 'failed';
      const detail = ticket.status === 'ok' ? (ticket.id || '') : JSON.stringify(ticket.details || ticket.message || {});
      const n = byUser.get(t.user_id);
      db.get().prepare(`INSERT INTO notification_deliveries (id,notification_id,user_id,channel,status,detail,created_at)
        VALUES (?,?,?,?,?,?,?)`)
        .run(nid('dlv'), n.id, t.user_id, 'push', status, String(detail).slice(0, 500), now());
    });
  } catch (e) {
    const detail = 'push failed: ' + (e && e.message ? e.message : String(e));
    rows.forEach((t) => {
      const n = byUser.get(t.user_id);
      try {
        db.get().prepare(`INSERT INTO notification_deliveries (id,notification_id,user_id,channel,status,detail,created_at)
          VALUES (?,?,?,?,?,?,?)`)
          .run(nid('dlv'), n.id, t.user_id, 'push', 'failed', detail.slice(0, 500), now());
      } catch (err) { /* 记录失败不影响业务 */ }
    });
  } finally {
    clearTimeout(timer);
  }
}

/* 给一组用户发送同一条通知（站内 + 推送） */
function notifyUsers(userIds, payload) {
  const targets = Array.from(new Set((userIds || []).filter(Boolean)));
  if (!targets.length) return [];
  const created = [];
  targets.forEach((userId) => {
    try {
      const id = insertNotification(userId, payload.placeId || null, payload);
      created.push({ id, userId, title: payload.title, body: payload.body, type: payload.type, level: payload.level, entityType: payload.entityType, entityId: payload.entityId });
    } catch (e) {
      console.error('[notify] insert failed', e && e.message);
    }
  });
  if (created.length && payload.push !== false) {
    sendExpoPush(created).catch((e) => console.error('[notify] push error', e && e.message));
  }
  return created;
}

function placeVisible(user, placeId) {
  if (!placeId) return true;
  if (!user.roles || !user.roles.length) return false;
  if (user.roles.some((r) => r.role === 'platform_admin')) return true;
  return placeScope(user).has(placeId);
}

/* 按权限 + 辖区找到应收到通知的管理人员 */
function notifyPlaceStaff(placeId, payload, permissionCodes) {
  try {
    const users = security.usersWithPermission(null, permissionCodes);
    const ids = users.filter((u) => placeVisible(u, placeId)).map((u) => u.id);
    return notifyUsers(ids, Object.assign({}, payload, { placeId }));
  } catch (e) {
    console.error('[notify] staff failed', e && e.message);
    return [];
  }
}

module.exports = { notifyUsers, notifyPlaceStaff, placeVisible };
