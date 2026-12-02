'use strict';
(function () {
  const API = '/api/v1';
  const TOKEN_KEY = 'jj_admin_token';
  const TITLES = {
    overview: ['调度总览', '全平台实时状态'],
    events: ['急救事件', '接警、派车与状态流转'],
    fleet: ['车辆与物资', '智能急救车实时状态'],
    volunteers: ['志愿者管理', '审核、值守与服务时长'],
    aeds: ['AED 设备', '分布、状态与巡检记录'],
    audit: ['审计日志', '管理操作留痕']
  };
  const state = { token: localStorage.getItem(TOKEN_KEY) || '', user: null, panel: 'overview', sse: null, refreshTimer: null };
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function roles() { return (state.user && state.user.roles ? state.user.roles : []).map((r) => r.role); }
  function hasRole(...r) { return roles().some((x) => r.includes(x)); }
  function canFleet() { return hasRole('platform_admin', 'region_admin', 'org_admin', 'dispatcher'); }
  function canVerify() { return hasRole('platform_admin', 'region_admin', 'org_admin'); }

  async function api(path, opts) {
    const o = opts || {};
    const res = await fetch(API + path, {
      method: o.method || 'GET',
      credentials: 'include',
      headers: Object.assign({
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + state.token
      }, o.headers || {}),
      body: o.body ? JSON.stringify(o.body) : undefined
    });
    let json = {};
    try { json = await res.json(); } catch (e) { /* ignore */ }
    if (res.status === 401) { showGate(); throw new Error('登录已过期'); }
    if (!res.ok || json.ok === false) throw new Error(json.message || ('HTTP ' + res.status));
    return json.data;
  }

  function showGate() {
    $('#app').classList.add('hidden');
    $('#gate').classList.remove('hidden');
    if (state.sse) { state.sse.close(); state.sse = null; }
  }

  function showApp() {
    $('#gate').classList.add('hidden');
    $('#app').classList.remove('hidden');
  }

  function pill(status) {
    const map = {
      created: ['待派车', 'wait'], dispatched: ['已派车', 'info'], enroute: ['前往中', 'info'],
      arrived: ['已到达', 'ok'], closed: ['已结束', 'ok'], cancelled: ['已取消', 'bad'],
      patrol: ['巡逻中', 'ok'], charging: ['充电中', 'wait'], dispatching: ['出警中', 'info'],
      on_scene: ['现场处置', 'info'], online: ['在线', 'ok'], offline: ['离线', 'wait'],
      normal: ['正常', 'ok'], pending: ['待巡检', 'wait'], fault: ['故障', 'bad'],
      rejected: ['未通过', 'bad']
    };
    const v = map[status] || [status, 'wait'];
    return '<span class="pill ' + v[1] + '">' + v[0] + '</span>';
  }

  function fmt(ts) {
    if (!ts) return '—';
    try {
      const d = new Date(ts);
      return (d.getMonth() + 1) + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    } catch (e) { return ts; }
  }

  function switchPanel(name) {
    state.panel = name;
    $$('.nav-btn').forEach((b) => b.classList.toggle('on', b.dataset.panel === name));
    $$('main section').forEach((s) => s.classList.add('hidden'));
    $('#panel-' + name).classList.remove('hidden');
    $('#pageTitle').textContent = TITLES[name][0];
    $('#pageSub').textContent = TITLES[name][1];
    loadPanel(name);
  }

  async function loadPanel(name) {
    try {
      if (name === 'overview') await loadOverview();
      if (name === 'events') await loadEvents();
      if (name === 'fleet') await loadFleet();
      if (name === 'volunteers') await loadVolunteers();
      if (name === 'aeds') await loadAeds();
      if (name === 'audit') await loadAudit();
      $('#offlineBanner').classList.remove('show');
    } catch (e) {
      $('#offlineBanner').classList.add('show');
      toast(e.message);
    }
  }

  async function loadOverview() {
    const d = await api('/admin/overview');
    const k = [
      ['进行中事件', d.incidents.active, '今日 ' + d.incidents.today, 'danger'],
      ['巡逻车辆', d.vehicles.patrol, '低电量 ' + d.vehicles.lowBattery, d.vehicles.lowBattery ? 'warn' : 'ok'],
      ['在线志愿者', d.volunteers.online, '待审核 ' + d.volunteers.pending, 'ok'],
      ['AED 正常', d.aeds.normal, '待巡检 ' + d.aeds.pending, d.aeds.fault ? 'warn' : 'ok']
    ];
    $('#kpis').innerHTML = k.map((x) => '<div class="kpi ' + x[3] + '"><span>' + x[0] + '</span><b>' + x[1] + '<em>/ ' + x[2] + '</em></b></div>').join('');
    $('#recentRows').innerHTML = d.incidents.recent.length ? d.incidents.recent.map((i) =>
      '<tr><td><b>' + i.publicNo + '</b></td><td>' + i.placeId + '</td><td>' + pill(i.status) + '</td><td>' + fmt(i.createdAt) + '</td></tr>'
    ).join('') : '<tr><td colspan="4" class="empty">暂无急救事件</td></tr>';
    $('#resourceBox').innerHTML = [
      ['车辆', d.vehicles.total + ' 台', '巡逻 ' + d.vehicles.patrol + ' · 出警 ' + d.vehicles.dispatching + ' · 充电 ' + d.vehicles.charging],
      ['志愿者', d.volunteers.total + ' 人', '在线 ' + d.volunteers.online + ' · 待审核 ' + d.volunteers.pending],
      ['AED', d.aeds.total + ' 台', '正常 ' + d.aeds.normal + ' · 待巡检 ' + d.aeds.pending + ' · 故障 ' + d.aeds.fault]
    ].map((x) => '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #1B222E"><b style="font-size:12px">' + x[0] + '</b><span style="text-align:right;font-size:10px;color:#98A3B5">' + x[1] + '<br/>' + x[2] + '</span></div>').join('');
  }

  async function loadEvents() {
    const d = await api('/incidents');
    $('#eventCount').textContent = d.items.length + ' 条';
    $('#eventRows').innerHTML = d.items.length ? d.items.map((i) => {
      let actions = '';
      if (i.status === 'created') actions = '<button class="act" data-event="dispatch" data-id="' + i.id + '">派车</button>';
      else if (i.status === 'dispatched') actions = '<button class="act" data-event="arrive" data-id="' + i.id + '">到达</button>';
      else if (i.status === 'arrived') actions = '<button class="act" data-event="close" data-id="' + i.id + '">结束</button>';
      return '<tr><td><b>' + i.publicNo + '</b><span class="sub">' + (i.dispatch && i.dispatch.vehicle ? i.dispatch.vehicle.name : '未派车') + '</span></td>' +
        '<td>' + i.place + '</td><td>' + (i.contact.name || '—') + '<span class="sub">' + (i.contact.phone || '') + '</span></td>' +
        '<td>' + pill(i.status) + '</td><td>' + fmt(i.createdAt) + '</td><td>' + actions + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="empty">暂无事件</td></tr>';
  }

  async function loadFleet() {
    const d = await api('/vehicles');
    $('#fleetCount').textContent = d.items.length + ' 台';
    $('#fleetRows').innerHTML = d.items.map((v) => {
      const gear = Object.entries(v.supplies).filter(([, n]) => n > 0).map(([k, n]) => ({ aed: 'AED', oxygen: '氧气', bandage: '止血包', stretcher: '担架', kit: '药箱' }[k] || k) + '×' + n).join(' · ');
      const actions = canFleet()
        ? (v.status === 'charging'
          ? '<button class="act" data-vehicle="recall" data-id="' + v.id + '">结束充电</button>'
          : '<button class="act" data-vehicle="charge" data-id="' + v.id + '">去充电</button>')
        : '<span class="sub">只读</span>';
      return '<tr><td><b>' + v.name + '</b><span class="sub">' + v.zone + '</span></td><td>' + v.place + '</td><td>' + pill(v.status) + '</td>' +
        '<td>' + v.battery + '%' + (v.battery <= 40 ? '<span class="sub" style="color:#FFC46B">低于 40%</span>' : '') + '</td>' +
        '<td class="sub">' + gear + '</td><td>' + actions + '</td></tr>';
    }).join('');
  }

  async function loadVolunteers() {
    const d = await api('/volunteers');
    $('#volCount').textContent = '共 ' + d.items.length + ' 人 · 在线 ' + d.items.filter((v) => v.status === 'online').length;
    $('#volRows').innerHTML = d.items.map((v) => {
      const op = v.pending
        ? '<button class="act" data-vol="' + v.id + '" ' + (canVerify() ? '' : 'disabled') + '>审核通过</button>'
        : '<span class="sub">已认证</span>';
      return '<tr><td><b>' + v.name + '</b><span class="sub">' + (v.phone || '') + '</span></td><td>' + v.place + '</td>' +
        '<td>' + v.level + '<span class="sub">' + v.certs.join(' · ') + '</span></td><td>' + v.hours + ' h</td>' +
        '<td>' + pill(v.pending ? 'pending' : v.status) + '</td><td>' + op + '</td></tr>';
    }).join('');
  }

  async function loadAeds() {
    const d = await api('/aeds');
    $('#aedCount').textContent = '共 ' + d.items.length + ' 台';
    $('#aedRows').innerHTML = d.items.map((a) => '<tr><td><b>' + a.name + '</b></td><td>' + a.place + '</td>' +
      '<td class="sub">' + a.address + '<br/>' + (a.hours || '') + '</td><td>' + pill(a.status) + '</td>' +
      '<td>' + (a.lastInspectionAt || '—') + '</td><td><button class="act" data-aed="' + a.id + '" ' + (canFleet() ? '' : 'disabled') + '>记录巡检</button></td></tr>').join('');
  }

  async function loadAudit() {
    const d = await api('/admin/audit');
    $('#auditRows').innerHTML = d.items.map((r) => '<tr><td>' + fmt(r.at) + '</td><td><b>' + r.action + '</b></td><td>' + (r.entity || '') + '<span class="sub">' + (r.entityId || '') + '</span></td><td>' + (r.placeId || '—') + '</td></tr>').join('');
  }

  async function boot() {
    if (!state.token) return showGate();
    try {
      state.user = await api('/auth/me');
      showApp();
      $('#whoName').textContent = state.user.name;
      $('#whoRole').textContent = roles().map((r) => ({ platform_admin: '平台管理员', region_admin: '区域管理员', org_admin: '机构管理员', dispatcher: '调度员' }[r] || r)).join(' / ');
      switchPanel('overview');
      connectSSE();
    } catch (e) { showGate(); }
  }

  function connectSSE() {
    if (!window.EventSource || !state.token) return;
    if (state.sse) state.sse.close();
    state.sse = new EventSource(API + '/events?token=' + encodeURIComponent(state.token));
    state.sse.onmessage = () => scheduleRefresh();
    ['incident.updated', 'vehicle.updated', 'task.updated', 'aed.updated'].forEach((evt) => {
      state.sse.addEventListener(evt, () => scheduleRefresh());
    });
    state.sse.onerror = () => { /* 浏览器自动重连 */ };
  }

  function scheduleRefresh() {
    clearTimeout(state.refreshTimer);
    state.refreshTimer = setTimeout(() => loadPanel(state.panel), 600);
  }

  $('#loginBtn').addEventListener('click', async () => {
    $('#loginErr').textContent = '';
    const account = $('#account').value.trim();
    const password = $('#password').value;
    if (!account || !password) { $('#loginErr').textContent = '请输入账号与密码'; return; }
    try {
      const d = await fetch(API + '/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'include', body: JSON.stringify({ account, password })
      }).then((r) => r.json());
      if (!d.ok) throw new Error(d.message || '登录失败');
      state.token = d.data.token;
      localStorage.setItem(TOKEN_KEY, state.token);
      state.user = d.data.user;
      showApp();
      $('#whoName').textContent = state.user.name;
      $('#whoRole').textContent = roles().map((r) => ({ platform_admin: '平台管理员', region_admin: '区域管理员', org_admin: '机构管理员', dispatcher: '调度员' }[r] || r)).join(' / ');
      switchPanel('overview');
      connectSSE();
    } catch (e) { $('#loginErr').textContent = e.message; }
  });

  $('#password').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#loginBtn').click(); });

  $$('.nav-btn').forEach((b) => b.addEventListener('click', () => switchPanel(b.dataset.panel)));

  document.addEventListener('click', async (e) => {
    const ev = e.target.closest('[data-event]');
    if (ev) {
      try {
        await api('/incidents/' + ev.dataset.id + '/' + ev.dataset.event, { method: 'POST', body: {} });
        toast('操作成功');
        loadEvents(); loadOverview();
      } catch (err) { toast(err.message); }
      return;
    }
    const vh = e.target.closest('[data-vehicle]');
    if (vh) {
      try {
        await api('/vehicles/' + vh.dataset.id + '/commands', { method: 'POST', body: { command: vh.dataset.vehicle } });
        toast('车辆指令已下发');
        loadFleet(); loadOverview();
      } catch (err) { toast(err.message); }
      return;
    }
    const vol = e.target.closest('[data-vol]');
    if (vol) {
      try {
        await api('/volunteers/' + vol.dataset.vol + '/verify', { method: 'POST', body: { decision: 'approved' } });
        toast('志愿者审核通过');
        loadVolunteers(); loadOverview();
      } catch (err) { toast(err.message); }
      return;
    }
    const aed = e.target.closest('[data-aed]');
    if (aed) {
      try {
        await api('/aeds/' + aed.dataset.aed + '/inspections', { method: 'POST', body: { result: 'normal', items: ['device_present', 'battery_ok', 'electrode_ok', 'access_clear'] } });
        toast('巡检已记录');
        loadAeds(); loadOverview();
      } catch (err) { toast(err.message); }
      return;
    }
  });

  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    localStorage.removeItem(TOKEN_KEY);
    state.token = '';
    showGate();
  });

  $('#exportBtn').addEventListener('click', async () => {
    try {
      const res = await fetch(API + '/admin/export/incidents.csv', { headers: { Authorization: 'Bearer ' + state.token } });
      if (!res.ok) throw new Error('导出失败');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'incidents.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { toast(e.message); }
  });

  $('#legalBtn').addEventListener('click', async () => {
    try {
      const d = await api('/legal/current');
      toast('当前协议 v' + d.version + ' · 发布于 ' + d.published_at.slice(0, 10));
    } catch (e) { toast(e.message); }
  });

  window.addEventListener('online', () => { $('#offlineBanner').classList.remove('show'); loadPanel(state.panel); });
  window.addEventListener('offline', () => $('#offlineBanner').classList.add('show'));

  boot();
})();
