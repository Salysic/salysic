'use strict';
const crypto = require('crypto');
const db = require('../db');
const security = require('../security');

function now() { return new Date().toISOString(); }
function id(prefix) { return prefix + '_' + crypto.randomBytes(8).toString('hex'); }

function tokenFrom(req) {
  const auth = req.headers.authorization;
  if (auth && /^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim();
  if (req.query && req.query.token) return String(req.query.token);
  const cookie = req.headers.cookie;
  if (cookie) {
    const m = cookie.match(/(?:^|;\s*)jj_admin=([^;]+)/);
    if (m) {
      try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
    }
  }
  return null;
}

function placeScope(user) {
  const roles = (user && user.roles) || [];
  // 平台管理员 scope 为 null，表示全量可见
  if (roles.some((r) => r.role === 'platform_admin')) return null;
  const placeIds = roles.map((r) => r.place_id).filter(Boolean);
  if (!placeIds.length) return new Set();
  // 辖区层级很浅（省/市/区/村），直接一次性载入后在内存中向下展开，
  // 避免依赖递归 CTE，SQLite 与 PostgreSQL 行为一致。
  const rows = db.get().prepare('SELECT id, parent_id FROM places').all();
  const children = new Map();
  rows.forEach((r) => {
    if (!r.parent_id) return;
    if (!children.has(r.parent_id)) children.set(r.parent_id, []);
    children.get(r.parent_id).push(r.id);
  });
  const scope = new Set();
  const queue = placeIds.slice();
  while (queue.length) {
    const cur = queue.pop();
    if (scope.has(cur)) continue;
    scope.add(cur);
    (children.get(cur) || []).forEach((child) => queue.push(child));
  }
  return scope;
}

function canPlace(user, placeId) {
  const scope = placeScope(user);
  if (scope === null) return true;
  return scope.has(placeId);
}

function authRequired(req, res, next) {
  const token = tokenFrom(req);
  if (!token) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '请先登录' });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const row = db.get().prepare('SELECT * FROM auth_tokens WHERE token_hash = ? AND revoked_at IS NULL').get(tokenHash);
  if (!row) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '登录已失效' });
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return res.status(401).json({ ok: false, code: 'TOKEN_EXPIRED', message: '登录已过期' });
  }
  const user = db.get().prepare('SELECT id,name,phone,email FROM users WHERE id = ?').get(row.user_id);
  if (!user) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '用户不存在' });
  const roles = db.get().prepare('SELECT role, place_id FROM user_roles WHERE user_id = ?').all(user.id);
  req.user = { ...user, roles };
  req.permissions = security.permissionsFor(req.user);
  req.tokenId = row.id;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '请先登录' });
    const ok = (req.user.roles || []).some((r) => roles.includes(r.role));
    if (!ok) return res.status(403).json({ ok: false, code: 'FORBIDDEN_ROLE', message: '无权执行该操作' });
    next();
  };
}

function audit(userId, action, entityType, entityId, placeId, payload) {
  db.get().prepare('INSERT INTO audit_logs (id,user_id,action,entity_type,entity_id,place_id,payload_json,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(id('log'), userId, action, entityType, entityId, placeId || null, JSON.stringify(payload || {}), now());
}

function idempotency(req, res, next) {
  const key = req.headers['x-idempotency-key'];
  if (!key) return next();
  const existing = db.get().prepare('SELECT response_json FROM sync_ops WHERE idempotency_key = ? AND user_id = ?').get(key, req.user.id);
  if (existing && existing.response_json) {
    try {
      const stored = JSON.parse(existing.response_json);
      return res.status(stored.status || 200).json(stored.body);
    } catch (e) { /* 解析失败则继续执行 */ }
  }
  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      db.get().prepare(`INSERT INTO sync_ops (idempotency_key,user_id,op_type,payload_hash,response_json,created_at)
        VALUES (?,?,?,?,?,?)
        ON CONFLICT (idempotency_key,user_id) DO UPDATE SET
          op_type=excluded.op_type, payload_hash=excluded.payload_hash,
          response_json=excluded.response_json, created_at=excluded.created_at`)
        .run(key, req.user.id, req.originalUrl || req.path, '', JSON.stringify({ status: res.statusCode, body }), now());
    } catch (e) { /* 记录失败不影响响应 */ }
    return origJson(body);
  };
  next();
}

module.exports = { tokenFrom, placeScope, authRequired, requireRole, canPlace, audit, id, now, idempotency };
