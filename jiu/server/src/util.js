'use strict';
const crypto = require('crypto');

function uid(prefix) {
  return (prefix || 'id') + '_' + crypto.randomBytes(9).toString('hex');
}
function nowIso() {
  return new Date().toISOString();
}
function hashPassword(password) {
  const salt = crypto.randomBytes(12).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(password, stored) {
  if (!stored) return false;
  const parts = String(stored).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const hash = crypto.scryptSync(String(password), parts[1], 32).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(parts[2], 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
function token() {
  return crypto.randomBytes(24).toString('hex');
}
function num(v, d) {
  const n = Number(v);
  return Number.isFinite(n) ? n : (d === undefined ? 0 : d);
}
function str(v) {
  return v === null || v === undefined ? '' : String(v);
}
function parseJson(v, fallback) {
  if (v === null || v === undefined || v === '') return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return fallback; }
}
function money(n) { return Math.round(num(n) * 100) / 100; }

module.exports = { uid, nowIso, hashPassword, verifyPassword, token, num, str, parseJson, money };
