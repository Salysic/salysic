'use strict';
const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const security = require('../security');
const { authRequired, audit, id, now } = require('../middleware/auth');

const router = express.Router();

function makeToken(userId, req) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  db.get().prepare('INSERT INTO auth_tokens (id,user_id,token_hash,device_id,expires_at,created_at) VALUES (?,?,?,?,?,?)')
    .run(id('tok'), userId, crypto.createHash('sha256').update(token).digest('hex'), req.headers['user-agent'] || '', expires, now());
  return { token, expires };
}

function publicUser(userId) {
  const u = db.get().prepare('SELECT id,name,phone,email,created_at FROM users WHERE id = ?').get(userId);
  if (!u) return null;
  const roles = db.get()
    .prepare('SELECT ur.role, ur.place_id, r.name AS role_name FROM user_roles ur LEFT JOIN roles r ON r.code = ur.role WHERE ur.user_id = ?')
    .all(userId);
  const permissions = security.permissionsFor({ roles });
  const vol = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(userId);
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    roles,
    permissions,
    volunteer: vol ? {
      id: vol.id, placeId: vol.place_id, level: vol.level,
      certs: JSON.parse(vol.certs_json), status: vol.status,
      duty: !!vol.duty, pending: !!vol.pending, hours: vol.hours_total
    } : null
  };
}

router.post('/auth/register', (req, res) => {
  const { phone, email, password, name, place_id } = req.body || {};
  if (!phone && !email) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写手机号或邮箱' });
  if (!password || String(password).length < 8) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '密码至少 8 位' });
  if (!name) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请填写姓名' });
  const place = place_id || 'p-ty';
  if (!db.get().prepare('SELECT id FROM places WHERE id = ?').get(place)) {
    return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '辖区不存在' });
  }
  try {
    const p = db.hashPassword(String(password));
    const userId = id('u');
    db.get().prepare('INSERT INTO users (id,phone,email,password_salt,password_hash,name,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(userId, phone || null, email || null, p.salt, p.hash, name, now());
    db.get().prepare('INSERT INTO user_roles (user_id,role,place_id) VALUES (?,?,?)').run(userId, 'citizen', place);
    const { token, expires } = makeToken(userId, req);
    audit(userId, 'auth.register', 'user', userId, place, { phone, email });
    res.status(201).json({ ok: true, data: { token, expires_at: expires, user: publicUser(userId) } });
  } catch (e) {
    if (/UNIQUE|duplicate key/i.test(String(e.message))) return res.status(409).json({ ok: false, code: 'ACCOUNT_EXISTS', message: '该手机号或邮箱已注册' });
    throw e;
  }
});

router.post('/auth/login', (req, res) => {
  const { account, password } = req.body || {};
  if (!account || !password) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '请输入账号与密码' });
  const u = db.get().prepare('SELECT * FROM users WHERE phone = ? OR email = ?').get(account, account);
  if (!u || u.disabled_at) return res.status(401).json({ ok: false, code: 'INVALID_CREDENTIALS', message: '账号或密码错误' });
  const hash = crypto.scryptSync(String(password), u.password_salt, 64);
  const expected = Buffer.from(u.password_hash, 'hex');
  if (hash.length !== expected.length || !crypto.timingSafeEqual(hash, expected)) {
    return res.status(401).json({ ok: false, code: 'INVALID_CREDENTIALS', message: '账号或密码错误' });
  }
  const { token, expires } = makeToken(u.id, req);
  const roles = db.get().prepare('SELECT role FROM user_roles WHERE user_id = ?').all(u.id).map((r) => r.role);
  const isAdmin = roles.some((r) => ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'].includes(r));
  if (isAdmin) {
    res.setHeader('Set-Cookie', `jj_admin=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${30 * 24 * 3600}; SameSite=Lax`);
  }
  audit(u.id, 'auth.login', 'user', u.id, null, { admin: isAdmin });
  res.json({ ok: true, data: { token, expires_at: expires, user: publicUser(u.id) } });
});

router.post('/auth/logout', authRequired, (req, res) => {
  db.get().prepare('UPDATE auth_tokens SET revoked_at = ? WHERE id = ?').run(now(), req.tokenId);
  res.setHeader('Set-Cookie', 'jj_admin=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
  res.json({ ok: true, data: { loggedOut: true } });
});

router.get('/auth/me', authRequired, (req, res) => {
  res.json({ ok: true, data: publicUser(req.user.id) });
});

router.get('/legal/current', (req, res) => {
  const legal = db.get().prepare('SELECT version, published_at, body FROM legal_versions ORDER BY published_at DESC LIMIT 1').get();
  res.json({ ok: true, data: legal });
});

router.get('/consent', authRequired, (req, res) => {
  const current = db.get().prepare('SELECT version FROM legal_versions ORDER BY published_at DESC LIMIT 1').get();
  const mine = db.get().prepare('SELECT version, scope_json, agreed_at FROM consents WHERE user_id = ? ORDER BY agreed_at DESC LIMIT 1').get(req.user.id);
  res.json({
    ok: true,
    data: {
      currentVersion: current ? current.version : null,
      agreed: !!mine && current && mine.version === current.version,
      record: mine ? { version: mine.version, scope: JSON.parse(mine.scope_json), agreedAt: mine.agreed_at } : null
    }
  });
});

router.post('/consent', authRequired, (req, res) => {
  const { version, scope } = req.body || {};
  const current = db.get().prepare('SELECT version FROM legal_versions ORDER BY published_at DESC LIMIT 1').get();
  if (!current || version !== current.version) {
    return res.status(409).json({ ok: false, code: 'LEGAL_VERSION_MISMATCH', message: '协议版本已更新，请重新阅读' });
  }
  db.get().prepare('INSERT INTO consents (id,user_id,version,scope_json,agreed_at,device_hash) VALUES (?,?,?,?,?,?)')
    .run(id('cons'), req.user.id, version, JSON.stringify(scope || ['location', 'health', 'contacts']), now(), null);
  audit(req.user.id, 'consent.accept', 'consent', version, null, { scope });
  res.status(201).json({ ok: true, data: { version, agreed: true } });
});

module.exports = router;
