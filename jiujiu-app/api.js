/* 救在身边 · 后端 API 客户端与离线队列
 * 默认不连接后端（baseUrl 为空），所有写操作进入本机 outbox，接入真实服务后
 * 只需调用 JJApi.setBaseUrl('https://api.example.com/api/v1') 即可自动补传。
 * 接口契约见 docs/api-contract.md。 */
(function () {
  'use strict';

  const OUTBOX_KEY = 'jn_outbox_v1';
  const CONFIG = {
    baseUrl: (window.JJ_CONFIG && window.JJ_CONFIG.apiBase ? String(window.JJ_CONFIG.apiBase) : '').replace(/\/$/, ''),
    timeout: 8000
  };

  const ENDPOINTS = {
    login: 'POST /auth/login',
    consent: 'GET/POST /consent',
    health: 'GET/PUT /health',
    incidentCreate: 'POST /incidents',
    incidentDetail: 'GET /incidents/{id}',
    incidentCancel: 'POST /incidents/{id}/cancel',
    dispatch: 'POST /incidents/{id}/dispatch',
    vehicles: 'GET /vehicles',
    vehicleCommand: 'POST /vehicles/{id}/commands',
    volunteers: 'GET /volunteers',
    volunteerVerify: 'POST /volunteers/{id}/verify',
    tasks: 'GET /tasks',
    taskAccept: 'POST /tasks/{id}/accept',
    taskCheckin: 'POST /tasks/{id}/checkin',
    taskComplete: 'POST /tasks/{id}/complete',
    aeds: 'GET /aeds',
    aedInspection: 'POST /aeds/{id}/inspections',
    syncBatch: 'POST /sync/batch'
  };

  function readQueue() {
    try {
      const raw = localStorage.getItem(OUTBOX_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeQueue(arr) {
    try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(arr)); } catch (e) { /* 忽略 */ }
  }

  function pending() {
    return readQueue().length;
  }

  function enqueue(type, payload) {
    const q = readQueue();
    q.push({
      id: 'op_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      type: type,
      payload: payload || {},
      createdAt: new Date().toISOString(),
      attempts: 0
    });
    writeQueue(q);
    window.dispatchEvent(new CustomEvent('jj:outbox', { detail: { pending: q.length } }));
    return q.length;
  }

  async function request(path, options) {
    if (!CONFIG.baseUrl) {
      const err = new Error('后端未配置');
      err.code = 'NO_BACKEND';
      throw err;
    }
    const opts = options || {};
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONFIG.timeout);
    try {
      const res = await fetch(CONFIG.baseUrl + path, {
        method: opts.method || 'GET',
        headers: Object.assign({
          'Content-Type': 'application/json',
          'X-Idempotency-Key': opts.idempotencyKey || ('idem_' + Date.now())
        }, opts.token ? { Authorization: 'Bearer ' + opts.token } : {}),
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        signal: controller.signal
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        const err = new Error(json.message || ('HTTP ' + res.status));
        err.code = json.code || 'HTTP_' + res.status;
        err.status = res.status;
        throw err;
      }
      return json.data !== undefined ? json.data : json;
    } finally {
      clearTimeout(timer);
    }
  }

  /* 逐条上传离线队列；无后端或离线时保持本地，不伪造成功 */
  async function flush() {
    const q = readQueue();
    if (!q.length) return { mode: 'empty', synced: 0, pending: 0 };
    if (!CONFIG.baseUrl) return { mode: 'local', synced: 0, pending: q.length };
    if (typeof navigator !== 'undefined' && !navigator.onLine) return { mode: 'offline', synced: 0, pending: q.length };

    let synced = 0;
    const remain = [];
    for (const op of q) {
      try {
        await request('/sync/batch', {
          method: 'POST',
          idempotencyKey: op.id,
          body: { operations: [op] }
        });
        synced++;
      } catch (e) {
        op.attempts = (op.attempts || 0) + 1;
        remain.push(op);
      }
    }
    writeQueue(remain);
    window.dispatchEvent(new CustomEvent('jj:outbox', { detail: { pending: remain.length } }));
    return { mode: 'remote', synced, pending: remain.length };
  }

  function setBaseUrl(url) {
    CONFIG.baseUrl = String(url || '').replace(/\/$/, '');
  }

  window.JJ_API = { CONFIG, ENDPOINTS, request, enqueue, pending, flush, setBaseUrl };
})();
