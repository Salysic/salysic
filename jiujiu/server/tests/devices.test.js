'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createApp } = require('../src/app');

async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jiujiu-dev-test-'));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  delete process.env.DEEPSEEK_API_KEY;
  delete process.env.AI_API_KEY;
  const app = await createApp();
  const server = app.listen(0);
  const port = server.address().port;
  const root = `http://127.0.0.1:${port}`;
  const base = root + '/api/v1';
  const close = () => new Promise((resolve) => server.close(() => {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    resolve();
  }));
  return { base, close };
}

async function req(base, method, p, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(base + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function login(base, account, password) {
  const r = await req(base, 'POST', '/auth/login', null, { account, password });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json.data.token;
}

test('智能设备：绑定、详情、告警与真实接入令牌', async () => {
  const { base, close } = await startServer();
  try {
    const citizen = await login(base, '13800000000', 'Citizen12345');
    const admin = await login(base, 'admin@jiujiu.cn', 'Admin12345');

    const list = await req(base, 'GET', '/devices', citizen);
    assert.equal(list.status, 200);
    assert.ok(list.json.data.mine.some((d) => d.id === 'd-watch-1'), '预置手表应属于陈小满');
    assert.ok(list.json.data.shared.some((d) => d.type === 'aed'), '辖区 AED 网关应可见');

    const bind = await req(base, 'POST', '/devices/bind', citizen, { code: 'JJ-DEMO-8888' });
    assert.equal(bind.status, 201, JSON.stringify(bind.json));
    assert.equal(bind.json.data.device.ownerName, '陈小满');

    const detail = await req(base, 'GET', '/devices/d-band-1', citizen);
    assert.equal(detail.status, 200);
    assert.equal(detail.json.data.mine, true);

    const alert = await req(base, 'POST', '/devices/d-band-1/test-alert', citizen, {});
    assert.equal(alert.status, 201);
    const after = await req(base, 'GET', '/devices/d-band-1', citizen);
    assert.equal(after.json.data.device.status, 'alarm');
    assert.ok(after.json.data.events.some((e) => e.level === 'critical'));

    const adminDetail = await req(base, 'GET', '/admin/devices/d-aed-1', admin);
    assert.equal(adminDetail.status, 200);
    const token = adminDetail.json.data.device.ingestToken;
    assert.ok(token && token.length >= 20, '管理端应能取得接入令牌');

    const ingest = await fetch(base + '/device-ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Device-Token': token },
      body: JSON.stringify({ hr: 188, spo2: 86, battery: 55, fall: true, lat: 38.155, lng: 114.531 })
    });
    const ingestJson = await ingest.json();
    assert.equal(ingest.status, 201, JSON.stringify(ingestJson));
    assert.equal(ingestJson.data.status, 'alarm');

    const ingested = await req(base, 'GET', '/admin/devices/d-aed-1', admin);
    assert.ok(ingested.json.data.telemetry.length >= 1);
    const types = ingested.json.data.events.map((e) => e.type);
    assert.ok(types.includes('sos') && types.includes('heart_rate') && types.includes('spo2'));

    const bad = await fetch(base + '/device-ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Device-Token': 'invalid' },
      body: JSON.stringify({ hr: 70 })
    });
    assert.equal(bad.status, 401);

    const created = await req(base, 'POST', '/admin/devices', admin, {
      placeId: 'p-ty', type: 'wearable', name: '测试手环', model: 'Test-1', serialNo: 'SN-T-1'
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.ok(created.json.data.device.bindCode.startsWith('JJ-'));
    assert.ok(created.json.data.device.ingestToken);

    const scope = await req(base, 'GET', `/admin/devices?placeId=p-jm`, admin);
    assert.equal(scope.status, 200);
  } finally {
    await close();
  }
});

test('急救助手：无模型密钥时回退知识库，情景演练可完成并评分', async () => {
  const { base, close } = await startServer();
  try {
    const token = await login(base, '13800000000', 'Citizen12345');

    const status = await req(base, 'GET', '/assistant/status', token);
    assert.equal(status.status, 200);
    assert.equal(status.json.data.enabled, false);

    const ask = await req(base, 'POST', '/assistant/ask', token, { question: '有人噎住了说不出话怎么办' });
    assert.equal(ask.status, 200);
    assert.equal(ask.json.data.source, 'kb');
    assert.equal(ask.json.data.matched, 'choking');
    assert.ok(ask.json.data.steps.length >= 3);

    const sims = await req(base, 'GET', '/assistant/simulations', token);
    assert.equal(sims.status, 200);
    assert.ok(sims.json.data.items.length >= 4);

    const start = await req(base, 'POST', '/assistant/simulations/subway-cpr/start', token, {});
    assert.equal(start.status, 201, JSON.stringify(start.json));
    assert.ok(start.json.data.turn.situation);
    assert.ok(start.json.data.turn.options.length >= 2);
    const runId = start.json.data.runId;

    let last = null;
    for (let i = 0; i < 3; i += 1) {
      last = await req(base, 'POST', '/assistant/simulations/subway-cpr/turn', token, {
        runId, action: '按急救流程处置并观察患者'
      });
      assert.equal(last.status, 200, JSON.stringify(last.json));
    }
    assert.equal(last.json.data.turn.done, true);
    assert.ok(last.json.data.turn.score >= 0);
    assert.ok(last.json.data.turn.debrief.length >= 1);

    const runs = await req(base, 'GET', '/assistant/simulations/runs/mine', token);
    assert.equal(runs.status, 200);
    assert.ok(runs.json.data.items.some((r) => r.id === runId && r.status === 'completed'));
  } finally {
    await close();
  }
});
