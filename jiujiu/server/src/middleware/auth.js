'use strict';
const crypto = require('crypto');
const db = require('../db');

function now() { return new Date().toISOString(); }
function sha256(v) { return crypto.createHash('sha256').update(v).digest('hex'); }
function id(prefix) { return prefix + '_' + crypto.randomBytes(8).toString('hex'); }

function tokenFrom(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  if (req.query && req.query.token) return String(req.query.token);
  const cookie = req.headers.cookie || '';
  const hit = cookie.split(';').map((s) => s.trim()).find((s) => s.startsWith('jj_admin='));
  return hit ? decodeURIComponent(hit.slice(9)) : '';
}

function placeScope(user) {
  if (!user) return [];
  const roles = user.roles;
  if (roles.some((r) => r.role === 'platform_admin')) return null;
  const bases = roles.map((r) => r.place_id).filter(Boolean);
  if (!bases.length) return [];
  const stmt = db.get().prepare(`WITH RECURSIVE tree(id) AS (
      SELECT id FROM places WHERE id IN (${bases.map(() => '?').join(',')})
      UNION ALL
      SELECT p.id FROM places p JOIN tree t ON p.parent_id = t.id
    ) SELECT id FROM tree`);
  return stmt.all(...bases).map((r) => r.id);
}

function authRequired(req, res, next) {
  const token = tokenFrom(req);
  if (!token) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '请先登录' });
  const row = db.get().prepare(`SELECT t.id AS token_id, t.expires_at, u.* FROM auth_tokens t
    JOIN users u ON u.id = t.user_id
    WHERE t.token_hash = ? AND t.revoked_at IS NULL AND t.expires_at > ?`).get(sha256(token), now());
  if (!row) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '登录已过期，请重新登录' });
  const roles = db.get().prepare('SELECT role, place_id FROM user_roles WHERE user_id = ?').all(row.id);
  req.user = { id: row.id, name: row.name, phone: row.phone, email: row.email, roles, scope: placeScope({ roles }) };
  req.tokenId = row.token_id;
  next();
}

function requireRole(...allowed) {
  return (req, res, next) => {
    const roles = (req.user && req.user.roles ? req.user.roles.map((r) => r.role) : []);
    if (!roles.some((r) => allowed.includes(r))) {
      return res.status(403).json({ ok: false, code: 'FORBIDDEN_ROLE', message: '当前角色无权执行此操作' });
    }
    next();
  };
}

function canPlace(user, placeId) {
  if (!user) return false;
  if (user.scope === null) return true;
  return user.scope.includes(placeId);
}

function audit(actorId, action, entity, entityId, placeId, meta) {
  try {
    db.get().prepare('INSERT INTO audit_logs (id,actor_id,action,entity,entity_id,place_id,meta_json,created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(id('aud'), actorId, action, entity, entityId, placeId, JSON.stringify(meta || {}), now());
  } catch (e) { /* 审计失败不阻断主流程 */ }
}

function idempotency(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const key = req.headers['x-idempotency-key'];
  if (!key || !req.user) return next();
  const hash = sha256(JSON.stringify(req.body || {}));
  const row = db.get().prepare('SELECT payload_hash, response_json FROM sync_ops WHERE idempotency_key = ? AND user_id = ?').get(key, req.user.id);
  if (row) {
    if (row.payload_hash !== hash) {
      return res.status(409).json({ ok: false, code: 'IDEMPOTENCY_MISMATCH', message: '相同幂等键对应了不同内容' });
    }
    res.set('X-Idempotent-Replay', '1');
    return res.status(200).json(JSON.parse(row.response_json));
  }
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      try {
        db.get().prepare('INSERT OR REPLACE INTO sync_ops (idempotency_key,user_id,op_type,payload_hash,response_json,created_at) VALUES (?,?,?,?,?,?)')
          .run(key, req.user.id, req.path, hash, JSON.stringify(body), now());
      } catch (e) { /* 忽略 */ }
    }
    return originalJson(body);
  };
  next();
}

module.exports = { authRequired, requireRole, canPlace, placeScope, audit, idempotency, sha256, id, now };
