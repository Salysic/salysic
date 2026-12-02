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
async function patch(base, token, path, body) {
  const res = await fetch(base + path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body)
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}
async function del(base, token, path) {
  const res = await fetch(base + path, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
  return { status: res.status, json: await res.json().catch(() => null) };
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

test('自定义角色：细粒度权限与服务端强制校验', async () => {
  const { base, close } = await startServer();
  try {
    const admin = await login(base, 'admin@jiujiu.cn', 'Admin12345');
    const perms = await get(base, admin, '/admin/permissions');
    assert.equal(perms.status, 200);
    assert.ok(perms.json.data.modules.length >= 10, '权限模块应完整');

    const role = await post(base, admin, '/admin/roles', { code: 'ops_viewer', name: '运营观察员', permissions: ['dashboard.view', 'incident.view'] });
    assert.equal(role.status, 201, JSON.stringify(role.json));

    const user = await post(base, admin, '/admin/users', {
      name: '观察员', phone: '13912340001', password: 'Observe123', placeId: 'p-ty',
      roles: [{ role: 'ops_viewer', placeId: 'p-ty' }]
    });
    assert.equal(user.status, 201, JSON.stringify(user.json));

    const token = await login(base, '13912340001', 'Observe123');
    const me = await get(base, token, '/auth/me');
    assert.deepEqual(me.json.data.permissions.sort(), ['dashboard.view', 'incident.view'].sort());
    assert.equal((await get(base, token, '/admin/overview')).status, 200);
    const forbidden = await get(base, token, '/admin/users');
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.json.code, 'FORBIDDEN_PERMISSION');
    assert.equal((await post(base, token, '/admin/roles', { name: '越权角色', permissions: ['user.view'] })).status, 403);
  } finally { await close(); }
});

test('管理端事件调度、备注、结案与通知触达', async () => {
  const { base, close } = await startServer();
  try {
    const citizen = await login(base, '13800000000', 'Citizen12345');
    const created = await post(base, citizen, '/incidents', {
      placeId: 'p-ty', lat: 38.146, lng: 114.571, symptoms: ['胸痛'], contactName: '陈小满', contactPhone: '13800000000'
    });
    assert.equal(created.status, 201);
    const id = created.json.data.incident.id;
    const publicNo = created.json.data.incident.publicNo;

    const admin = await login(base, 'admin@jiujiu.cn', 'Admin12345');
    const list = await get(base, admin, '/admin/incidents?q=' + publicNo);
    assert.equal(list.status, 200);
    assert.equal(list.json.data.total, 1);

    const note = await post(base, admin, `/admin/incidents/${id}/note`, { note: '已联系家属' });
    assert.equal(note.status, 200);
    const detail = await get(base, admin, '/admin/incidents/' + id);
    assert.ok(detail.json.data.timeline.some((t) => t.type === 'note'), '备注应进入时间线');
    assert.ok(Array.isArray(detail.json.data.options.vehicles));

    const closed = await post(base, admin, `/admin/incidents/${id}/close`, { note: '处置完成' });
    assert.equal(closed.status, 200);
    assert.equal(closed.json.data.status, 'closed');

    const mine = await get(base, citizen, '/notifications');
    assert.ok(mine.json.data.items.some((x) => x.type === 'incident.closed'), '居民应收到结案通知');
    const adminN = await get(base, admin, '/admin/notifications?unread=1');
    assert.ok(adminN.json.data.unread >= 1, '管理员应收到新呼救通知');
    if (adminN.json.data.items.length) {
      const read = await post(base, admin, '/admin/notifications/' + adminN.json.data.items[0].id + '/read', {});
      assert.equal(read.status, 200);
    }
  } finally { await close(); }
});

test('资源管理：车辆/AED 增删改与辖区隔离', async () => {
  const { base, close } = await startServer();
  try {
    const org = await login(base, 'org@jiujiu.cn', 'Org12345'); // p-ty
    const created = await post(base, org, '/admin/vehicles', {
      placeId: 'p-ty', name: '测试急救车', model: '纯电', battery: 88, lat: 38.146, lng: 114.571, range: 90, zone: '村口'
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const vid = created.json.data.id;

    const cross = await post(base, org, '/admin/vehicles', { placeId: 'p-yg', name: '跨区车' });
    assert.equal(cross.status, 403);
    assert.equal(cross.json.code, 'FORBIDDEN_SCOPE');

    const aed = await post(base, org, '/admin/aeds', { placeId: 'p-ty', name: '测试 AED', address: '村卫生室', battery: 90 });
    assert.equal(aed.status, 201);
    const aid = aed.json.data.id;
    const upd = await put(base, org, '/admin/aeds/' + aid, { name: '测试 AED（已改名）', status: 'normal' });
    assert.equal(upd.status, 200);
    const insp = await post(base, org, '/admin/aeds/' + aid + '/inspections', { result: 'fault', items: ['device_present'] });
    assert.equal(insp.status, 201);
    assert.equal(insp.json.data.result, 'fault');

    assert.equal((await del(base, org, '/admin/vehicles/' + vid)).status, 200);
    assert.equal((await del(base, org, '/admin/aeds/' + aid)).status, 200);
  } finally { await close(); }
});

test('组织与用户管理：创建、禁用、启用', async () => {
  const { base, close } = await startServer();
  try {
    const admin = await login(base, 'admin@jiujiu.cn', 'Admin12345');
    const place = await post(base, admin, '/admin/places', { name: '测试社区', parentId: 'p-ty', type: 'community', centerLat: 38.15, centerLng: 114.58 });
    assert.equal(place.status, 201, JSON.stringify(place.json));
    const pid = place.json.data.id;

    const user = await post(base, admin, '/admin/users', {
      name: '新调度员', phone: '13912340002', password: 'Dispatch999', placeId: pid,
      roles: [{ role: 'dispatcher', placeId: pid }]
    });
    assert.equal(user.status, 201, JSON.stringify(user.json));
    const uid = user.json.data.id;
    assert.ok((await login(base, '13912340002', 'Dispatch999')));

    const disabled = await patch(base, admin, '/admin/users/' + uid, { disabled: true });
    assert.equal(disabled.status, 200);
    assert.equal((await post(base, null, '/auth/login', { account: '13912340002', password: 'Dispatch999' })).status, 401);

    assert.equal((await patch(base, admin, '/admin/users/' + uid, { disabled: false })).status, 200);
    assert.ok((await login(base, '13912340002', 'Dispatch999')));

    const delPlace = await del(base, admin, '/admin/places/' + pid);
    assert.equal(delPlace.status, 409, '仍有用户引用时不能删除辖区');
    assert.equal(delPlace.json.code, 'PLACE_IN_USE');
  } finally { await close(); }
});

test('通知发送与目标辖区校验', async () => {
  const { base, close } = await startServer();
  try {
    const admin = await login(base, 'admin@jiujiu.cn', 'Admin12345');
    const sent = await post(base, admin, '/admin/notifications', {
      title: '调度演练通知', body: '今晚 20:00 进行系统演练', level: 'warning', placeId: 'p-sjz', roles: ['dispatcher']
    });
    assert.equal(sent.status, 201, JSON.stringify(sent.json));
    assert.ok(sent.json.data.sent >= 1);

    const dispatch = await login(base, 'dispatch@jiujiu.cn', 'Dispatch12345');
    const inbox = await get(base, dispatch, '/admin/notifications?pageSize=50');
    assert.ok(inbox.json.data.items.some((n) => n.title === '调度演练通知'));

    const citizen = await login(base, '13800000000', 'Citizen12345');
    const denied = await post(base, citizen, '/admin/notifications', { title: '越权通知' });
    assert.equal(denied.status, 403);
  } finally { await close(); }
});

test('系统设置、地图配置与数据清理', async () => {
  const { base, close } = await startServer();
  try {
    const org = await login(base, 'org@jiujiu.cn', 'Org12345');
    assert.equal((await get(base, org, '/admin/settings')).status, 403);

    const admin = await login(base, 'admin@jiujiu.cn', 'Admin12345');
    const saved = await put(base, admin, '/admin/settings', { amapKey: 'test-amap-key', amapSecurityCode: 'test-secret', pushEnabled: true });
    assert.equal(saved.status, 200);
    const cfg = await get(base, admin, '/admin/map-config');
    assert.equal(cfg.json.data.key, 'test-amap-key');

    const citizen = await login(base, '13800000000', 'Citizen12345');
    await post(base, citizen, '/incidents', { placeId: 'p-ty', lat: 38.146, lng: 114.571, symptoms: ['晕厥'] });
    const before = await get(base, admin, '/admin/incidents');
    assert.ok(before.json.data.total >= 1);

    const wrong = await post(base, admin, '/admin/maintenance/clear', { confirm: 'NO', targets: ['incidents'] });
    assert.equal(wrong.status, 400);
    const cleared = await post(base, admin, '/admin/maintenance/clear', { confirm: 'CLEAR', targets: ['incidents', 'notifications'] });
    assert.equal(cleared.status, 200);
    const after = await get(base, admin, '/admin/incidents');
    assert.equal(after.json.data.total, 0);
    const inbox = await get(base, citizen, '/notifications');
    assert.equal(inbox.json.data.items.length, 0);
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
