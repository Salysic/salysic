'use strict';
/* 管理后台：组织、用户与角色权限 */
const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const security = require('../security');
const { authRequired, canPlace, audit, id, now } = require('../middleware/auth');

const router = express.Router();
const ADMIN_ROLES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'];
const SYSTEM_ROLE_CODES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher', 'citizen', 'volunteer'];

function isPlatform(user) {
  return (user.roles || []).some((r) => r.role === 'platform_admin');
}

function usersWithRoles() {
  const users = db.get().prepare('SELECT id,name,phone,email,created_at,disabled_at FROM users ORDER BY created_at DESC').all();
  const rows = db.get().prepare(`SELECT ur.user_id, ur.role, ur.place_id, r.name AS role_name
    FROM user_roles ur LEFT JOIN roles r ON r.code = ur.role`).all();
  const byUser = new Map();
  rows.forEach((r) => {
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
    byUser.get(r.user_id).push({ role: r.role, roleName: r.role_name || r.role, placeId: r.place_id });
  });
  return users.map((u) => ({
    id: u.id, name: u.name, phone: u.phone, email: u.email,
    createdAt: u.created_at, disabled: !!u.disabled_at,
    roles: byUser.get(u.id) || []
  }));
}

function visibleUsers(req) {
  const all = usersWithRoles();
  if (isPlatform(req.user)) return all;
  return all.filter((u) => u.roles.some((r) => r.placeId && canPlace(req.user, r.placeId)));
}

function assertAssignable(req, roleCodes, placeId) {
  if (!Array.isArray(roleCodes) || !roleCodes.length) {
    return { error: { status: 400, code: 'VALIDATION_FAILED', message: '至少分配一个角色' } };
  }
  if (placeId && !canPlace(req.user, placeId)) {
    return { error: { status: 403, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区分配角色' } };
  }
  if (!isPlatform(req.user) && roleCodes.some((c) => ['platform_admin', 'region_admin'].includes(c))) {
    return { error: { status: 403, code: 'FORBIDDEN_ROLE', message: '只有平台管理员可以分配平台/区域管理员角色' } };
  }
  for (const code of roleCodes) {
    if (!db.get().prepare('SELECT code FROM roles WHERE code = ?').get(code)) {
      return { error: { status: 400, code: 'VALIDATION_FAILED', message: '角色不存在：' + code } };
    }
  }
  return {};
}

function replaceUserRoles(userId, roles) {
  db.get().prepare('DELETE FROM user_roles WHERE user_id = ?').run(userId);
  const add = db.get().prepare('INSERT OR IGNORE INTO user_roles (user_id,role,place_id) VALUES (?,?,?)');
  roles.forEach((r) => add.run(userId, r.role, r.placeId || null));
}

/* ---------------- 组织架构 ---------------- */
router.get('/places', authRequired, security.requirePermission('place.view'), (req, res) => {
  const rows = db.get().prepare('SELECT * FROM places ORDER BY level, id').all();
  const visible = rows.filter((p) => canPlace(req.user, p.id));
  const counts = {
    users: db.get().prepare('SELECT place_id, COUNT(*) AS n FROM user_roles GROUP BY place_id').all(),
    vehicles: db.get().prepare('SELECT place_id, COUNT(*) AS n FROM vehicles GROUP BY place_id').all(),
    aeds: db.get().prepare('SELECT place_id, COUNT(*) AS n FROM aeds GROUP BY place_id').all(),
    volunteers: db.get().prepare('SELECT place_id, COUNT(*) AS n FROM volunteers GROUP BY place_id').all()
  };
  const mapCount = (rows2) => new Map(rows2.map((r) => [r.place_id, Number(r.n)]));
  const userCount = mapCount(counts.users);
  const vehicleCount = mapCount(counts.vehicles);
  const aedCount = mapCount(counts.aeds);
  const volCount = mapCount(counts.volunteers);
  res.json({
    ok: true,
    data: {
      items: visible.map((p) => ({
        id: p.id, parentId: p.parent_id, level: p.level, name: p.name, type: p.type,
        center: { lat: p.center_lat, lng: p.center_lng },
        counts: {
          users: userCount.get(p.id) || 0, vehicles: vehicleCount.get(p.id) || 0,
          aeds: aedCount.get(p.id) || 0, volunteers: volCount.get(p.id) || 0
        }
      }))
    }
  });
});

router.post('/places', authRequired, security.requirePermission('place.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写辖区名称' });
  const parentId = b.parentId || null;
  let level = 1;
  if (parentId) {
    const parent = db.get().prepare('SELECT * FROM places WHERE id = ?').get(parentId);
    if (!parent) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '上级辖区不存在' });
    if (!canPlace(req.user, parentId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区下新建' });
    level = parent.level + 1;
  } else if (!isPlatform(req.user)) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '只有平台管理员可以创建顶级辖区' });
  }
  const pid = id('p');
  db.get().prepare('INSERT INTO places (id,parent_id,level,name,type,center_lat,center_lng) VALUES (?,?,?,?,?,?,?)')
    .run(pid, parentId, level, b.name, b.type || 'community', b.centerLat || null, b.centerLng || null);
  audit(req.user.id, 'place.create', 'place', pid, pid, { name: b.name });
  res.status(201).json({ ok: true, data: { id: pid } });
});

router.put('/places/:id', authRequired, security.requirePermission('place.manage'), (req, res) => {
  const p = db.get().prepare('SELECT * FROM places WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '辖区不存在' });
  if (!canPlace(req.user, p.id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权编辑该辖区' });
  const b = req.body || {};
  db.get().prepare('UPDATE places SET name = ?, type = ?, center_lat = ?, center_lng = ? WHERE id = ?')
    .run(b.name || p.name, b.type || p.type, b.centerLat === undefined ? p.center_lat : b.centerLat, b.centerLng === undefined ? p.center_lng : b.centerLng, p.id);
  audit(req.user.id, 'place.update', 'place', p.id, p.id, { name: b.name || p.name });
  res.json({ ok: true, data: { id: p.id } });
});

router.delete('/places/:id', authRequired, security.requirePermission('place.manage'), (req, res) => {
  const p = db.get().prepare('SELECT * FROM places WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '辖区不存在' });
  if (!canPlace(req.user, p.id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权删除该辖区' });
  const child = db.get().prepare('SELECT COUNT(*) AS n FROM places WHERE parent_id = ?').get(p.id);
  if (Number(child.n) > 0) return res.status(409).json({ ok: false, code: 'PLACE_HAS_CHILDREN', message: '请先删除下级辖区' });
  const checks = [
    ['users', 'SELECT COUNT(*) AS n FROM user_roles WHERE place_id = ?'],
    ['vehicles', 'SELECT COUNT(*) AS n FROM vehicles WHERE place_id = ?'],
    ['aeds', 'SELECT COUNT(*) AS n FROM aeds WHERE place_id = ?'],
    ['volunteers', 'SELECT COUNT(*) AS n FROM volunteers WHERE place_id = ?'],
    ['tasks', 'SELECT COUNT(*) AS n FROM tasks WHERE place_id = ?']
  ];
  for (const [name, sql] of checks) {
    if (Number(db.get().prepare(sql).get(p.id).n) > 0) {
      return res.status(409).json({ ok: false, code: 'PLACE_IN_USE', message: '该辖区仍有' + name + '，不能删除' });
    }
  }
  db.get().prepare('DELETE FROM places WHERE id = ?').run(p.id);
  audit(req.user.id, 'place.delete', 'place', p.id, p.id, { name: p.name });
  res.json({ ok: true, data: { deleted: true } });
});

/* ---------------- 用户 ---------------- */
router.get('/users', authRequired, security.requirePermission('user.view'), (req, res) => {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(req.query.pageSize) || 20));
  let rows = visibleUsers(req);
  if (q) rows = rows.filter((u) => [u.name, u.phone, u.email].some((v) => v && String(v).includes(q)));
  if (req.query.role) rows = rows.filter((u) => u.roles.some((r) => r.role === req.query.role));
  if (req.query.disabled === '1') rows = rows.filter((u) => u.disabled);
  const total = rows.length;
  const items = rows.slice((page - 1) * pageSize, page * pageSize);
  res.json({ ok: true, data: { items, total, page, pageSize } });
});

router.post('/users', authRequired, security.requirePermission('user.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写姓名' });
  if (!b.phone && !b.email) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写手机号或邮箱' });
  if (!b.password || String(b.password).length < 8) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '密码至少 8 位' });
  const roles = Array.isArray(b.roles) ? b.roles : (b.role ? [{ role: b.role, placeId: b.placeId }] : []);
  const check = assertAssignable(req, roles.map((r) => r.role), b.placeId);
  if (check.error) return res.status(check.error.status).json({ ok: false, code: check.error.code, message: check.error.message });
  try {
    const p = db.hashPassword(String(b.password));
    const uid = id('u');
    db.get().prepare('INSERT INTO users (id,phone,email,password_salt,password_hash,name,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(uid, b.phone || null, b.email || null, p.salt, p.hash, b.name, now());
    replaceUserRoles(uid, roles.map((r) => ({ role: r.role, placeId: r.placeId || b.placeId || null })));
    audit(req.user.id, 'user.create', 'user', uid, b.placeId || null, { name: b.name, roles: roles.map((r) => r.role) });
    res.status(201).json({ ok: true, data: { id: uid } });
  } catch (e) {
    if (/UNIQUE|duplicate key/i.test(String(e.message))) return res.status(409).json({ ok: false, code: 'ACCOUNT_EXISTS', message: '该手机号或邮箱已存在' });
    throw e;
  }
});

router.patch('/users/:id', authRequired, security.requirePermission('user.manage'), (req, res) => {
  const u = db.get().prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '用户不存在' });
  const targetRoles = db.get().prepare('SELECT role, place_id FROM user_roles WHERE user_id = ?').all(u.id);
  if (!isPlatform(req.user) && !targetRoles.some((r) => r.place_id && canPlace(req.user, r.place_id))) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权管理该用户' });
  }
  const b = req.body || {};
  if (b.disabled !== undefined) {
    if (u.id === req.user.id) return res.status(409).json({ ok: false, code: 'SELF_ACTION', message: '不能禁用自己' });
    if (targetRoles.some((r) => r.role === 'platform_admin') && !isPlatform(req.user)) {
      return res.status(403).json({ ok: false, code: 'FORBIDDEN_ROLE', message: '只有平台管理员可以操作平台管理员账号' });
    }
    db.get().prepare('UPDATE users SET disabled_at = ? WHERE id = ?').run(b.disabled ? now() : null, u.id);
    if (b.disabled) db.get().prepare('UPDATE auth_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now(), u.id);
    audit(req.user.id, b.disabled ? 'user.disable' : 'user.enable', 'user', u.id, null, {});
  }
  if (b.name || b.phone !== undefined || b.email !== undefined) {
    try {
      db.get().prepare('UPDATE users SET name = ?, phone = ?, email = ? WHERE id = ?')
        .run(b.name || u.name, b.phone === undefined ? u.phone : (b.phone || null), b.email === undefined ? u.email : (b.email || null), u.id);
    } catch (e) {
      if (/UNIQUE|duplicate key/i.test(String(e.message))) return res.status(409).json({ ok: false, code: 'ACCOUNT_EXISTS', message: '该手机号或邮箱已存在' });
      throw e;
    }
    audit(req.user.id, 'user.update', 'user', u.id, null, { name: b.name || u.name });
  }
  res.json({ ok: true, data: { id: u.id } });
});

router.post('/users/:id/password', authRequired, security.requirePermission('user.manage'), (req, res) => {
  const u = db.get().prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '用户不存在' });
  const targetRoles = db.get().prepare('SELECT role, place_id FROM user_roles WHERE user_id = ?').all(u.id);
  if (!isPlatform(req.user) && !targetRoles.some((r) => r.place_id && canPlace(req.user, r.place_id))) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权管理该用户' });
  }
  if (!req.body || String(req.body.password || '').length < 8) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '密码至少 8 位' });
  }
  const p = db.hashPassword(String(req.body.password));
  db.get().prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?').run(p.salt, p.hash, u.id);
  db.get().prepare('UPDATE auth_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now(), u.id);
  audit(req.user.id, 'user.reset_password', 'user', u.id, null, {});
  res.json({ ok: true, data: { reset: true } });
});

router.put('/users/:id/roles', authRequired, security.requirePermission('user.manage'), (req, res) => {
  const u = db.get().prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '用户不存在' });
  const roles = Array.isArray((req.body || {}).roles) ? req.body.roles : [];
  const check = assertAssignable(req, roles.map((r) => r.role), roles[0] && roles[0].placeId);
  if (check.error) return res.status(check.error.status).json({ ok: false, code: check.error.code, message: check.error.message });
  const current = db.get().prepare('SELECT role, place_id FROM user_roles WHERE user_id = ?').all(u.id);
  if (u.id === req.user.id && current.some((r) => r.role === 'platform_admin') && !roles.some((r) => r.role === 'platform_admin')) {
    return res.status(409).json({ ok: false, code: 'SELF_ACTION', message: '不能移除自己的平台管理员角色' });
  }
  replaceUserRoles(u.id, roles.map((r) => ({ role: r.role, placeId: r.placeId || null })));
  audit(req.user.id, 'user.roles', 'user', u.id, null, { roles: roles.map((r) => r.role) });
  res.json({ ok: true, data: { id: u.id, roles } });
});

/* ---------------- 角色与权限 ---------------- */
router.get('/permissions', authRequired, security.requirePermission('role.view'), (req, res) => {
  res.json({ ok: true, data: { modules: security.permissionCatalog() } });
});

router.get('/roles', authRequired, security.requirePermission('role.view'), (req, res) => {
  const roles = db.get().prepare('SELECT * FROM roles ORDER BY is_system DESC, code').all();
  const counts = db.get().prepare('SELECT role, COUNT(*) AS n FROM user_roles GROUP BY role').all();
  const countMap = new Map(counts.map((r) => [r.role, Number(r.n)]));
  const rp = db.get().prepare('SELECT role_code, permission_code FROM role_permissions').all();
  res.json({
    ok: true,
    data: {
      items: roles.map((r) => ({
        code: r.code, name: r.name, description: r.description, isSystem: !!r.is_system,
        users: countMap.get(r.code) || 0,
        permissions: rp.filter((p) => p.role_code === r.code).map((p) => p.permission_code)
      }))
    }
  });
});

router.post('/roles', authRequired, security.requirePermission('role.manage'), (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写角色名称' });
  let code = String(b.code || '').trim().toLowerCase();
  if (!code) code = 'custom_' + crypto.randomBytes(3).toString('hex');
  if (!/^[a-z][a-z0-9_]{2,31}$/.test(code)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '角色标识需为 3-32 位小写字母、数字或下划线' });
  }
  if (db.get().prepare('SELECT code FROM roles WHERE code = ?').get(code)) {
    return res.status(409).json({ ok: false, code: 'ROLE_EXISTS', message: '角色标识已存在' });
  }
  const permissions = Array.isArray(b.permissions) ? b.permissions : [];
  const invalid = permissions.filter((p) => !req.permissions.includes(p));
  if (invalid.length) return res.status(403).json({ ok: false, code: 'FORBIDDEN_PERMISSION', message: '不能授予自己没有的权限：' + invalid.join(', ') });
  db.get().prepare('INSERT INTO roles (code,name,description,is_system,created_at) VALUES (?,?,?,?,?)')
    .run(code, b.name, b.description || '', 0, now());
  const add = db.get().prepare('INSERT OR IGNORE INTO role_permissions (role_code,permission_code) VALUES (?,?)');
  permissions.forEach((p) => add.run(code, p));
  audit(req.user.id, 'role.create', 'role', code, null, { permissions });
  res.status(201).json({ ok: true, data: { code } });
});

router.put('/roles/:code', authRequired, security.requirePermission('role.manage'), (req, res) => {
  const role = db.get().prepare('SELECT * FROM roles WHERE code = ?').get(req.params.code);
  if (!role) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '角色不存在' });
  if (role.is_system) return res.status(409).json({ ok: false, code: 'SYSTEM_ROLE', message: '系统角色不可修改，请新建自定义角色' });
  const b = req.body || {};
  const permissions = Array.isArray(b.permissions) ? b.permissions : [];
  const invalid = permissions.filter((p) => !req.permissions.includes(p));
  if (invalid.length) return res.status(403).json({ ok: false, code: 'FORBIDDEN_PERMISSION', message: '不能授予自己没有的权限：' + invalid.join(', ') });
  db.get().prepare('UPDATE roles SET name = ?, description = ? WHERE code = ?').run(b.name || role.name, b.description === undefined ? role.description : b.description, role.code);
  db.get().prepare('DELETE FROM role_permissions WHERE role_code = ?').run(role.code);
  const add = db.get().prepare('INSERT OR IGNORE INTO role_permissions (role_code,permission_code) VALUES (?,?)');
  permissions.forEach((p) => add.run(role.code, p));
  audit(req.user.id, 'role.update', 'role', role.code, null, { permissions });
  res.json({ ok: true, data: { code: role.code } });
});

router.delete('/roles/:code', authRequired, security.requirePermission('role.manage'), (req, res) => {
  const role = db.get().prepare('SELECT * FROM roles WHERE code = ?').get(req.params.code);
  if (!role) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '角色不存在' });
  if (role.is_system) return res.status(409).json({ ok: false, code: 'SYSTEM_ROLE', message: '系统角色不可删除' });
  const used = db.get().prepare('SELECT COUNT(*) AS n FROM user_roles WHERE role = ?').get(role.code);
  if (Number(used.n) > 0) return res.status(409).json({ ok: false, code: 'ROLE_IN_USE', message: '仍有用户使用该角色' });
  db.get().prepare('DELETE FROM role_permissions WHERE role_code = ?').run(role.code);
  db.get().prepare('DELETE FROM roles WHERE code = ?').run(role.code);
  audit(req.user.id, 'role.delete', 'role', role.code, null, {});
  res.json({ ok: true, data: { deleted: true } });
});

module.exports = { router, usersWithRoles, isPlatform, ADMIN_ROLES, SYSTEM_ROLE_CODES };
