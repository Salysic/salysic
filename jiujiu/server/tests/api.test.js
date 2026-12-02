'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'jiujiu-test-'));
const { createApp } = require('../src/app');

let server;
let base;

test.before(async () => {
  const app = await createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = 'http://127.0.0.1:' + server.address().port + '/api/v1';
});

test.after(() => new Promise((resolve) => server.close(resolve)));

async function call(method, url, token, body, headers) {
  const res = await fetch(base + url, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, headers || {}),
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, json: await res.json() };
}

async function login(account, password) {
  const r = await call('POST', '/auth/login', null, { account, password });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json.data.token;
}

test('healthz 与静态后台', async () => {
  const res = await fetch(base.replace('/api/v1', '') + '/healthz');
  assert.equal(res.status, 200);
  const admin = await fetch(base.replace('/api/v1', '') + '/admin/');
  assert.equal(admin.status, 200);
});

test('注册需要有效字段并签发 token', async () => {
  const bad = await call('POST', '/auth/register', null, { email: 'x@x.com', password: '123' });
  assert.equal(bad.status, 400);
  const ok = await call('POST', '/auth/register', null, { email: 'new@jiujiu.cn', password: 'NewPass123', name: '新用户', place_id: 'p-ty' });
  assert.equal(ok.status, 201);
  assert.ok(ok.json.data.token);
  const me = await call('GET', '/auth/me', ok.json.data.token);
  assert.equal(me.json.data.name, '新用户');
});

test('呼救自动派车、幂等重放与取消', async () => {
  const token = await login('13800000000', 'Citizen12345');
  const body = { placeId: 'p-ty', lat: 38.146, lng: 114.571, symptoms: ['倒地'], contactName: '陈小满' };
  const first = await call('POST', '/incidents', token, body, { 'X-Idempotency-Key': 'inc-test-1' });
  assert.equal(first.status, 201);
  assert.equal(first.json.data.incident.status, 'dispatched');
  assert.ok(first.json.data.dispatch.vehicle);
  const replay = await call('POST', '/incidents', token, body, { 'X-Idempotency-Key': 'inc-test-1' });
  assert.equal(replay.status, 200);
  assert.equal(replay.json.data.incident.id, first.json.data.incident.id);
  const id = first.json.data.incident.id;
  const cancel = await call('POST', '/incidents/' + id + '/cancel', token, { reason: 'test' });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.json.data.status, 'cancelled');
});

test('志愿者值守、接单、签到、完成累计时长', async () => {
  const token = await login('vol1@jiujiu.cn', 'Vol12345');
  const me = await call('GET', '/volunteers/me', token);
  assert.equal(me.status, 200);
  const before = me.json.data.hours;
  const duty = await call('POST', '/volunteers/me/duty', token, { duty: true });
  assert.equal(duty.status, 200);
  const task = await call('POST', '/tasks/task-v1/accept', token, {});
  assert.equal(task.status, 201);
  const checkin = await call('POST', '/tasks/task-v1/checkin', token, { lat: 38.146, lng: 114.571 });
  assert.equal(checkin.status, 200);
  const done = await call('POST', '/tasks/task-v1/complete', token, { hours: 0.5 });
  assert.equal(done.status, 200);
  assert.equal(done.json.data.totalHours, before + 0.5);
});

test('AED 巡检与权限隔离', async () => {
  const vol = await login('vol1@jiujiu.cn', 'Vol12345');
  const inspect = await call('POST', '/aeds/v-aed-1/inspections', vol, { result: 'normal' });
  assert.equal(inspect.status, 201);
  const org = await login('org@jiujiu.cn', 'Org12345');
  const forbidden = await call('POST', '/aeds/c-aed-1/inspections', org, { result: 'normal' });
  assert.equal(forbidden.status, 403);
});

test('后台 RBAC：机构只能审核本辖区志愿者', async () => {
  const org = await login('org@jiujiu.cn', 'Org12345');
  const denied = await call('POST', '/volunteers/vol_c1/verify', org, { decision: 'approved' });
  assert.equal(denied.status, 403);
  const ok = await call('POST', '/volunteers/vol_v3/verify', org, { decision: 'approved', certs: ['红十字救护员证'] });
  assert.equal(ok.status, 200);
  const dispatcher = await login('dispatch@jiujiu.cn', 'Dispatch12345');
  const noAudit = await call('POST', '/volunteers/vol_v3/verify', dispatcher, { decision: 'approved' });
  assert.equal(noAudit.status, 403);
});

test('离线批量同步幂等，不重复累计时长', async () => {
  const token = await login('vol2@jiujiu.cn', 'Vol12345');
  const ops = { operations: [{ id: 'op-test-1', type: 'volunteer.task.completed', payload: { taskId: 'task-v2', hours: 1.5 } }] };
  const a = await call('POST', '/sync/batch', token, ops);
  assert.equal(a.status, 200);
  assert.equal(a.json.data.results[0].status, 'applied');
  const b = await call('POST', '/sync/batch', token, ops);
  assert.equal(b.status, 200);
  assert.equal(b.json.data.results[0].status, 'applied');
  const me = await call('GET', '/volunteers/me', token);
  assert.equal(me.json.data.hours, 76 + 1.5);
});

test('健康档案乐观锁', async () => {
  const token = await login('13800000000', 'Citizen12345');
  const h = await call('GET', '/health', token);
  const version = h.json.data.version;
  const ok = await call('PUT', '/health', token, { name: '陈小满', blood: 'O 型', version }, { 'If-Match': String(version) });
  assert.equal(ok.status, 200);
  const conflict = await call('PUT', '/health', token, { name: '陈小满', blood: 'A 型', version }, { 'If-Match': String(version) });
  assert.equal(conflict.status, 409);
});

test('管理总览与审计', async () => {
  const token = await login('admin@jiujiu.cn', 'Admin12345');
  const overview = await call('GET', '/admin/overview', token);
  assert.equal(overview.status, 200);
  assert.ok(overview.json.data.incidents.total >= 1);
  const audit = await call('GET', '/admin/audit', token);
  assert.equal(audit.status, 200);
  assert.ok(audit.json.data.items.length >= 1);
});
