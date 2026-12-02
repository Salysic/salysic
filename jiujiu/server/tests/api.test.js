'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createApp } = require('../src/app');

async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jiujiu-test-'));
  process.env.DATA_DIR = dir;
  const app = await createApp();
  const server = app.listen(0);
  const port = server.address().port;
  const root = `http://127.0.0.1:${port}`;
  const base = root + '/api/v1';
  const close = () =>
    new Promise((resolve) =>
      server.close(() => {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
        resolve();
      })
    );
  return { root, base, close };
}

async function post(base, token, path, body, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (opts.idempotency) headers['X-Idempotency-Key'] = opts.idempotency;
  if (opts.ifMatch) headers['If-Match'] = String(opts.ifMatch);
  const res = await fetch(base + path, { method: 'POST', headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => null) };
}
async function put(base, token, path, body, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (opts.ifMatch) headers['If-Match'] = String(opts.ifMatch);
  const res = await fetch(base + path, { method: 'PUT', headers, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null) };
}
async function get(base, token, path) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(base + path, { headers });
  return { status: res.status, json: await res.json().catch(() => null) };
}
async function login(base, account, password) {
  const r = await post(base, null, '/auth/login', { account, password });
  assert.equal(r.status, 200, 'login failed: ' + JSON.stringify(r.json));
  return r.json.data.token;
}

test('healthz 与静态后台', async () => {
  const { root, base, close } = await startServer();
  try {
    const r = await fetch(root + '/healthz');
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.equal(j.service, 'jiujiu-api');

    const admin = await fetch(root + '/admin/');
    assert.equal(admin.status, 200);
    const html = await admin.text();
    assert.ok(html.includes('<!DOCTYPE html>'), 'admin html missing');
  } finally { await close(); }
});

test('注册需要有效字段并签发 token', async () => {
  const { base, close } = await startServer();
  try {
    const ok = await post(base, null, '/auth/register', { phone: '13900000999', password: 'Good12345', name: '测试用户', place_id: 'p-ty' });
    assert.equal(ok.status, 201);
    assert.ok(ok.json.data.token, '应签发 token');

    const weak = await post(base, null, '/auth/register', { phone: '13900000998', password: '123', name: '弱密码' });
    assert.equal(weak.status, 400);
    assert.equal(weak.json.code, 'VALIDATION_FAILED');

    const dup = await post(base, null, '/auth/register', { phone: '13900000999', password: 'Good12345', name: '重复' });
    assert.equal(dup.status, 409);
    assert.equal(dup.json.code, 'ACCOUNT_EXISTS');
  } finally { await close(); }
});

test('呼救自动派车、幂等重放与取消', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, '13800000000', 'Citizen12345');
    const first = await post(base, token, '/incidents', { placeId: 'p-ty', lat: 38.146, lng: 114.571, symptoms: ['倒地'], contactName: '陈小满', contactPhone: '13800000000' }, { idempotency: 'sos-1' });
    assert.equal(first.status, 201);
    assert.equal(first.json.data.incident.status, 'dispatched');
    assert.ok(first.json.data.incident.dispatch && first.json.data.incident.dispatch.vehicle, '应自动派车');
    const incidentId = first.json.data.incident.id;

    // 幂等：同一 key 返回同一事件，不产生新行
    const second = await post(base, token, '/incidents', { placeId: 'p-ty', lat: 38.146, lng: 114.571, symptoms: ['倒地'], contactName: '陈小满', contactPhone: '13800000000' }, { idempotency: 'sos-1' });
    assert.equal(second.status, 201);
    assert.equal(second.json.data.incident.id, incidentId, '幂等应返回同一事件');

    const list = await get(base, token, '/incidents?mine=1');
    assert.equal(list.json.data.items.length, 1, '不应重复建单');

    const cancel = await post(base, token, `/incidents/${incidentId}/cancel`, { reason: '误触' });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.json.data.status, 'cancelled');
  } finally { await close(); }
});

test('志愿者值守、接单、签到、完成累计时长', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, 'vol1@jiujiu.cn', 'Vol12345');
    const before = await get(base, token, '/volunteers/me');
    assert.equal(before.status, 200);
    const initialHours = before.json.data.hours;

    const duty = await post(base, token, '/volunteers/me/duty', { duty: true });
    assert.equal(duty.status, 200);
    assert.equal(duty.json.data.duty, true);

    const accept = await post(base, token, '/tasks/task-v1/accept', {});
    assert.equal(accept.status, 201, 'accept: ' + JSON.stringify(accept.json));

    const checkin = await post(base, token, '/tasks/task-v1/checkin', { lat: 38.146, lng: 114.571 });
    assert.equal(checkin.status, 200);
    assert.equal(checkin.json.data.status, 'checked_in');

    const complete = await post(base, token, '/tasks/task-v1/complete', { hours: 0.5 });
    assert.equal(complete.status, 200);
    assert.ok(complete.json.data.totalHours > initialHours, '应累计服务时长');
  } finally { await close(); }
});

test('AED 巡检与权限隔离', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, '13800000000', 'Citizen12345'); // p-ty
    const own = await post(base, token, '/aeds/v-aed-1/inspections', { result: 'normal', items: ['device_present'] });
    assert.equal(own.status, 201, '本辖区应可巡检');

    const other = await post(base, token, '/aeds/c-aed-1/inspections', { result: 'normal' });
    assert.equal(other.status, 403, '跨辖区应拒绝');
    assert.equal(other.json.code, 'FORBIDDEN_SCOPE');
  } finally { await close(); }
});

test('后台 RBAC：机构只能审核本辖区志愿者', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, 'org@jiujiu.cn', 'Org12345'); // p-ty
    const own = await post(base, token, '/volunteers/vol_v3/verify', { decision: 'approved' });
    assert.equal(own.status, 200, '本辖区应可审核');

    const other = await post(base, token, '/volunteers/vol_c3/verify', { decision: 'approved' });
    assert.equal(other.status, 403, '跨辖区应拒绝');
    assert.equal(other.json.code, 'FORBIDDEN_SCOPE');
  } finally { await close(); }
});

test('离线批量同步幂等，不重复累计时长', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, 'vol1@jiujiu.cn', 'Vol12345');
    const before = (await get(base, token, '/volunteers/me')).json.data.hours;

    const op = { id: 'op-sync-1', type: 'volunteer.task.completed', payload: { taskId: 'task-v2', hours: 1 } };
    const first = await post(base, token, '/sync/batch', { operations: [op] });
    assert.equal(first.status, 200);
    assert.equal(first.json.data.results[0].status, 'applied');

    const second = await post(base, token, '/sync/batch', { operations: [op] });
    assert.equal(second.json.data.results[0].status, 'applied', '重复应幂等返回成功');

    const after = (await get(base, token, '/volunteers/me')).json.data.hours;
    assert.equal(after, before + 1, '仅累计一次');
  } finally { await close(); }
});

test('健康档案乐观锁', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, '13800000000', 'Citizen12345');
    const read = await get(base, token, '/health');
    assert.equal(read.status, 200);
    const version = read.json.data.version;

    const updated = await put(base, token, '/health', { name: '陈小满', age: '33', blood: 'A', allergy: '青霉素', history: '高血压', meds: '氨氯地平' }, { ifMatch: version });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.version, version + 1);

    const stale = await put(base, token, '/health', { name: '陈小满', age: '34', blood: 'A', allergy: '', history: '', meds: '' }, { ifMatch: version });
    assert.equal(stale.status, 409);
    assert.equal(stale.json.code, 'CONFLICT_VERSION');
  } finally { await close(); }
});

test('管理总览与审计', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, 'admin@jiujiu.cn', 'Admin12345');
    const ov = await get(base, token, '/admin/overview');
    assert.equal(ov.status, 200);
    assert.ok(ov.json.data.incidents);
    assert.ok(ov.json.data.vehicles.total >= 8);
    assert.ok(ov.json.data.volunteers.total >= 9);
    assert.ok(ov.json.data.aeds.total >= 6);

    const audit = await get(base, token, '/admin/audit');
    assert.equal(audit.status, 200);
    assert.ok(Array.isArray(audit.json.data.items));

    const csv = await fetch(base + '/admin/export/incidents.csv', { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(csv.status, 200);
    const text = await csv.text();
    assert.ok(text.includes('事件编号'), 'CSV 表头缺失');
  } finally { await close(); }
});
