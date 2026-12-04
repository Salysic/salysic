'use strict';
const dbmod = require('./db');
const util = require('./util');

const ADMIN_ROLES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'];

async function loadUser(userId) {
  const db = dbmod.driverInit();
  const rows = await db.query('SELECT id, name, phone, email, disabled, created_at FROM users WHERE id = ?', [userId]);
  if (!rows.length) return null;
  const u = rows[0];
  if (u.disabled) return null;
  const roleRows = await db.query(
    `SELECT ur.role, ur.place_id, r.name AS role_name, r.permissions
     FROM user_roles ur LEFT JOIN roles r ON r.code = ur.role WHERE ur.user_id = ?`, [userId]);
  const roles = [];
  const permissions = new Set();
  const placeIds = new Set();
  for (const r of roleRows) {
    roles.push({ role: r.role, placeId: r.place_id || null });
    if (r.place_id) placeIds.add(r.place_id);
    if (r.role === 'platform_admin') {
      dbmod.ALL_PERMISSIONS.forEach((p) => permissions.add(p));
    } else {
      util.parseJson(r.permissions, []).forEach((p) => permissions.add(p));
    }
  }
  const volRows = await db.query('SELECT * FROM volunteers WHERE user_id = ?', [userId]);
  let volunteer = null;
  if (volRows.length) {
    const v = volRows[0];
    if (v.place_id) placeIds.add(v.place_id);
    volunteer = {
      id: v.id, level: v.level, pending: !!v.pending, status: v.status,
      duty: !!v.duty, hours: v.hours, placeId: v.place_id, place: v.place_name,
      certs: util.parseJson(v.certs, [])
    };
  }
  return {
    id: u.id, name: u.name, phone: u.phone, email: u.email,
    createdAt: u.created_at, disabled: !!u.disabled,
    roles, permissions: Array.from(permissions), placeIds: Array.from(placeIds),
    isAdmin: roles.some((r) => ADMIN_ROLES.includes(r.role)),
    volunteer
  };
}

/** 展开辖区及其全部下级 */
async function expandPlaces(ids) {
  if (!ids || !ids.length) return [];
  const db = dbmod.driverInit();
  const rows = await db.query('SELECT id, parent_id FROM places');
  const children = new Map();
  rows.forEach((r) => {
    if (!children.has(r.parent_id)) children.set(r.parent_id, []);
    children.get(r.parent_id).push(r.id);
  });
  const out = new Set();
  const walk = (id) => {
    if (out.has(id)) return;
    out.add(id);
    (children.get(id) || []).forEach(walk);
  };
  ids.forEach(walk);
  return Array.from(out);
}

async function scopePlaces(user) {
  if (!user) return [];
  if (user.roles.some((r) => r.role === 'platform_admin')) return null;
  if (!user.placeIds.length) return null;
  return expandPlaces(user.placeIds);
}

function scopedUserIds(user, placeIds) {
  if (placeIds === null) return null;
  if (!placeIds.length) return [];
  return placeIds;
}

async function userPlaceScope(user) {
  const places = await scopePlaces(user);
  return places;
}

function authMiddleware() {
  return async (req, res, next) => {
    try {
      let tok = '';
      const header = req.headers.authorization || '';
      if (/^Bearer\s+/i.test(header)) tok = header.replace(/^Bearer\s+/i, '').trim();
      if (!tok && req.query && req.query.token) tok = String(req.query.token);
      if (!tok) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '请先登录' });
      const db = dbmod.driverInit();
      const rows = await db.query('SELECT user_id FROM auth_tokens WHERE token = ?', [tok]);
      if (!rows.length) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '登录已过期，请重新登录' });
      const user = await loadUser(rows[0].user_id);
      if (!user) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '账号不可用' });
      req.user = user;
      req.token = tok;
      next();
    } catch (e) { next(e); }
  };
}

function requirePerm(perm) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '请先登录' });
    if (req.user.permissions.includes(perm) || req.user.roles.some((r) => r.role === 'platform_admin')) return next();
    return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: '没有该操作权限' });
  };
}

function requireAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin || !req.user.permissions.length) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: '该账号没有后台管理权限' });
  }
  next();
}

async function audit(user, action, entity, entityId, placeId, payload) {
  const db = dbmod.driverInit();
  await db.query(
    'INSERT INTO audit_logs (id, user_id, user_name, action, entity, entity_id, place_id, payload, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [util.uid('log'), user ? user.id : null, user ? user.name : 'system', action,
      entity || null, entityId || null, placeId || null, JSON.stringify(payload || {}), util.nowIso()]);
}

async function notify(userId, title, body, level, type, entityType, entityId) {
  const db = dbmod.driverInit();
  await db.query(
    'INSERT INTO notifications (id, user_id, title, body, level, type, entity_type, entity_id, read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)',
    [util.uid('ntf'), userId, title, body || '', level || 'info', type || 'system',
      entityType || null, entityId || null, util.nowIso()]);
}

module.exports = {
  ADMIN_ROLES, loadUser, expandPlaces, scopePlaces, userPlaceScope, scopedUserIds,
  authMiddleware, requirePerm, requireAdmin, audit, notify
};
