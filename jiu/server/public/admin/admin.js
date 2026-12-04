'use strict';
/* 智护方舟 · 管理后台（权限驱动 SPA） */
(function () {
  const API = '/api/v1';
  const TOKEN_KEY = 'jj_admin_token';
  const ACTIVE = ['created', 'dispatched', 'enroute', 'arrived'];
  const state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: null,
    permissions: [],
    panel: 'overview',
    sse: null,
    refreshTimer: null,
    unreadTimer: null,
    map: null,
    amapPromise: null,
    places: null,
    filters: {
      incidents: { status: '', placeId: '', q: '', page: 1 },
      vehicles: { placeId: '' },
      volunteers: { pending: '', placeId: '' },
      tasks: { placeId: '', status: '' },
      aeds: { placeId: '', status: '' },
      devices: { placeId: '', type: '', status: '' },
      users: { q: '', role: '', page: 1 },
      audit: { q: '', entity: '', from: '', to: '', page: 1 },
      notifications: { level: '' }
    }
  };

  const $ = (s) => document.querySelector(s);
  const view = () => $('#view');
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function fmt(ts, withYear) {
    if (!ts) return '—';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return ts;
    const p = (n) => String(n).padStart(2, '0');
    return (withYear ? d.getFullYear() + '-' : '') + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fmtDate(ts) { return ts ? String(ts).slice(0, 10) : '—'; }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function has(code) { return state.permissions.includes(code); }
  function anyOf(codes) { return codes.some(has); }

  function pill(status) {
    const map = {
      created: ['待派车', 'wait'], dispatched: ['已派车', 'info'], enroute: ['前往中', 'info'],
      arrived: ['已到达', 'ok'], closed: ['已结案', 'ok'], cancelled: ['已取消', 'bad'],
      patrol: ['巡逻中', 'ok'], idle: ['待命', 'mute'], charging: ['充电中', 'wait'],
      dispatching: ['出警中', 'info'], on_scene: ['现场处置', 'info'],
      online: ['在线', 'ok'], offline: ['离线', 'mute'], rejected: ['未通过', 'bad'],
      normal: ['正常', 'ok'], pending: ['待巡检', 'wait'], fault: ['故障', 'bad'],
      open: ['可报名', 'ok'], accepted: ['已接单', 'info'], checked_in: ['已签到', 'info'],
      completed: ['已完成', 'ok'], approved: ['已通过', 'ok'], certified: ['已认证', 'ok'],
      enrolled: ['已报名', 'info'], cancelled: ['已取消', 'mute'], closed: ['已截止', 'mute'],
      review_pending: ['待审核', 'wait'],
      alarm: ['告警', 'bad'], maintenance: ['维护中', 'wait'],
      finished: ['已结束', 'mute'],
      critical: ['紧急', 'bad'], warning: ['预警', 'wait'], success: ['完成', 'ok'], info: ['通知', 'info'], mute: ['一般', 'mute']
    };
    const v = map[status] || [status || '—', 'mute'];
    return '<span class="pill ' + v[1] + '">' + esc(v[0]) + '</span>';
  }

  const ROLE_NAMES = {
    platform_admin: '平台管理员', region_admin: '区域管理员', org_admin: '机构管理员',
    dispatcher: '调度员', citizen: '居民', volunteer: '志愿者'
  };
  function roleName(code) { return ROLE_NAMES[code] || code; }
  function rolesText(roles) { return (roles || []).map((r) => roleName(r.role) + (r.placeId ? '' : '')).join(' / ') || '—'; }

  async function api(path, opts) {
    const o = opts || {};
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    const res = await fetch(API + path, {
      method: o.method || 'GET', headers,
      body: o.body === undefined ? undefined : JSON.stringify(o.body)
    });
    let json = null;
    try { json = await res.json(); } catch (e) { /* ignore */ }
    if (res.status === 401) { showGate(); throw new Error('登录已过期，请重新登录'); }
    if (!res.ok || !json || json.ok === false) {
      throw new Error((json && json.message) || ('请求失败 HTTP ' + res.status));
    }
    return json.data;
  }

  function showGate() {
    $('#app').classList.add('hidden');
    $('#gate').classList.remove('hidden');
    if (state.sse) { state.sse.close(); state.sse = null; }
    clearTimeout(state.unreadTimer);
  }
  function showApp() {
    $('#gate').classList.add('hidden');
    $('#app').classList.remove('hidden');
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(title, body, footer, wide) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = body;
    $('#modalFoot').innerHTML = footer || '<button class="ghost" data-act="modal-close">关闭</button>';
    $('#modalCard').classList.toggle('wide', !!wide);
    $('#modal').classList.remove('hidden');
  }
  function closeModal() {
    $('#modal').classList.add('hidden');
    $('#modalBody').innerHTML = '';
    $('#modalFoot').innerHTML = '';
  }
  function confirmModal(title, text, okLabel, onOk, danger) {
    openModal(title, '<div class="note" style="line-height:2">' + esc(text) + '</div>',
      '<button class="ghost" data-act="modal-close">取消</button>' +
      '<button class="' + (danger ? 'danger-btn' : 'primary') + '" id="modalOk">' + esc(okLabel || '确认') + '</button>');
    $('#modalOk').onclick = async () => {
      try { await onOk(); closeModal(); } catch (e) { toast(e.message); }
    };
  }

  function field(label, input) {
    return '<div class="field"><label>' + esc(label) + '</label>' + input + '</div>';
  }
  function options(list, selected) {
    return (list || []).map((o) => '<option value="' + esc(o.value) + '"' + (String(o.value) === String(selected) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('');
  }
  function placeOptions(selected, includeAll) {
    const items = (state.places || []).map((p) => ({ value: p.id, label: '　'.repeat(Math.max(0, p.level - 1)) + p.name }));
    if (includeAll) items.unshift({ value: '', label: '全部辖区' });
    return options(items, selected);
  }

  async function getPlaces(force) {
    if (!state.places || force) {
      try {
        const d = await api('/admin/places');
        state.places = d.items;
      } catch (e) {
        state.places = [];
      }
    }
    return state.places;
  }
  function placeName(id) {
    const p = (state.places || []).find((x) => x.id === id);
    return p ? p.name : id || '—';
  }

  /* ---------------- 导航 ---------------- */
  const NAV = [
    { group: '调度指挥', items: [
      { key: 'overview', label: '调度总览', icon: '▤', perm: 'dashboard.view' },
      { key: 'incidents', label: '急救事件', icon: '✚', perm: 'incident.view' },
      { key: 'map', label: '地图态势', icon: '◎', perm: 'incident.view' }
    ] },
    { group: '资源管理', items: [
      { key: 'vehicles', label: '车辆与物资', icon: '⬒', perm: 'vehicle.view' },
      { key: 'volunteers', label: '志愿者', icon: '♟', perm: 'volunteer.view' },
      { key: 'tasks', label: '服务任务', icon: '▦', perm: 'task.view' },
      { key: 'aeds', label: 'AED 设备', icon: '❤', perm: 'aed.view' },
      { key: 'devices', label: '智能设备', icon: '◈', perm: 'device.view' }
    ] },
    { group: '培训与内容', items: [
      { key: 'training', label: '培训管理', icon: '▤', perm: 'training.view' },
      { key: 'content', label: '内容运营', icon: '✎', perm: 'announcement.manage' }
    ] },
    { group: '组织与权限', items: [
      { key: 'places', label: '组织架构', icon: '⌂', perm: 'place.view' },
      { key: 'rescuer', label: '救护员认证', icon: '◎', perm: 'volunteer.view' },
      { key: 'users', label: '用户管理', icon: '♚', perm: 'user.view' },
      { key: 'roles', label: '角色权限', icon: '⚿', perm: 'role.view' }
    ] },
    { group: '运营与安全', items: [
      { key: 'notifications', label: '通知中心', icon: '◔', perm: 'notification.view' },
      { key: 'audit', label: '审计日志', icon: '≡', perm: 'audit.view' },
      { key: 'settings', label: '系统设置', icon: '⚙', perm: 'setting.manage' }
    ] }
  ];

  function renderNav() {
    const html = NAV.map((g) => {
      const items = g.items.filter((i) => has(i.perm));
      if (!items.length) return '';
      return '<div class="side-group">' + esc(g.group) + '</div>' + items.map((i) =>
        '<button class="nav-btn' + (state.panel === i.key ? ' on' : '') + '" data-panel="' + i.key + '">' +
        '<span class="ico">' + i.icon + '</span>' + esc(i.label) + '</button>'
      ).join('');
    }).join('');
    $('#nav').innerHTML = html;
  }

  const TITLES = {
    overview: ['调度总览', '辖区实时态势、资源与告警'],
    incidents: ['急救事件', '接警、派车、到场与结案全流程'],
    map: ['地图态势', '事件、车辆与 AED 的真实坐标分布'],
    vehicles: ['车辆与物资', '车辆状态、电量、定位与随车物资'],
    volunteers: ['志愿者管理', '资质审核、等级与值守状态'],
    tasks: ['服务任务', '任务发布、报名、签到与服务时长'],
    aeds: ['AED 设备', '设备档案、巡检与耗材效期'],
    devices: ['智能设备', '可穿戴、AED 物联网与车载终端接入管理'],
    training: ['培训管理', '培训期次、名额与报名名单'],
    content: ['内容运营', '首页公告、急救题库与考核成绩'],
    places: ['组织架构', '多级辖区与资源归属'],
    rescuer: ['救护员认证', '审核救护员证件与认证申请'],
    users: ['用户管理', '账号、角色与数据范围'],
    roles: ['角色权限', '角色与权限点矩阵，支持自定义角色'],
    notifications: ['通知中心', '站内通知与手机推送记录'],
    audit: ['审计日志', '所有管理操作可追溯'],
    settings: ['系统设置', '地图、协议、通知与数据维护']
  };

  function switchPanel(key) {
    if (!TITLES[key]) key = 'overview';
    if (!has(NAV.flatMap((g) => g.items).find((i) => i.key === key)?.perm || '')) {
      key = NAV.flatMap((g) => g.items).find((i) => has(i.perm))?.key || 'overview';
    }
    state.panel = key;
    $('#pageTitle').textContent = TITLES[key][0];
    $('#pageSub').textContent = TITLES[key][1];
    renderNav();
    view().innerHTML = '<div class="loading">加载中…</div>';
    destroyMap();
    const fn = PANELS[key];
    Promise.resolve(fn()).catch((e) => {
      view().innerHTML = '<div class="empty">加载失败：' + esc(e.message) + '</div>';
      toast(e.message);
    });
  }

  /* ---------------- 总览 ---------------- */
  async function renderOverview() {
    const [d] = await Promise.all([api('/admin/overview'), getPlaces()]);
    const maxTrend = Math.max(1, ...d.incidents.trend.map((t) => t.count));
    const kpis = [
      ['进行中事件', d.incidents.active, '今日 ' + d.incidents.today + ' 起', d.incidents.active ? 'danger' : 'ok'],
      ['今日呼救', d.incidents.today, '昨日 ' + d.incidents.yesterday, 'blue'],
      ['平均响应', d.incidents.avgResponseMinutes + ' 分', '呼救→派车', 'ok'],
      ['在线志愿者', d.volunteers.online, '值守 ' + d.volunteers.onDuty + ' · 待审 ' + d.volunteers.pending, d.volunteers.pending ? 'warn' : 'ok'],
      ['可派车辆', d.vehicles.patrol, '低电量 ' + d.vehicles.lowBattery, d.vehicles.lowBattery ? 'warn' : 'ok'],
      ['AED 正常', d.aeds.normal, '故障 ' + d.aeds.fault + ' · 待巡检 ' + d.aeds.pending, d.aeds.fault ? 'danger' : 'ok']
    ];
    const kpiHtml = kpis.map((k) => '<div class="kpi ' + k[3] + '"><span>' + esc(k[0]) + '</span><b>' + esc(k[1]) + '<em>' + esc(k[2]) + '</em></b></div>').join('');
    const trend = d.incidents.trend.map((t) => '<div class="bar"><b>' + t.count + '</b><i style="height:' + Math.max(4, Math.round(t.count / maxTrend * 88)) + '%"></i><em>' + t.date.slice(5) + '</em></div>').join('');
    const recent = d.incidents.recent.length ? d.incidents.recent.map((i) =>
      '<tr data-act="incident-detail" data-id="' + esc(i.id) + '" style="cursor:pointer"><td><b>' + esc(i.publicNo) + '</b><span class="sub">' + esc(i.contact.name || '') + ' ' + esc(i.contact.phone || '') + '</span></td>' +
      '<td>' + esc(i.place) + '<span class="sub">' + esc((i.symptoms || []).join(' / ') || '—') + '</span></td>' +
      '<td>' + pill(i.status) + '</td><td>' + (i.vehicle ? esc(i.vehicle) + (i.etaMinutes ? '<span class="sub">' + i.etaMinutes + ' 分钟</span>' : '') : '—') + '</td>' +
      '<td>' + fmt(i.createdAt) + '</td></tr>'
    ).join('') : '<tr><td colspan="5" class="empty">暂无急救事件</td></tr>';
    const alarms = d.alarms.length ? d.alarms.slice(0, 9).map((a) =>
      '<div class="alarm ' + esc(a.level) + '"><i></i><div><b>' + esc(a.title) + '</b><span>' + esc(a.level === 'critical' ? '需立即处理' : a.level === 'warning' ? '建议尽快处理' : '待办事项') + '</span></div></div>'
    ).join('') : '<div class="empty">当前没有告警</div>';
    const scope = d.scope.platform ? '全平台' : (d.scope.placeNames.join('、') || '未分配辖区');

    view().innerHTML =
      '<div class="kpis">' + kpiHtml + '</div>' +
      '<div class="grid2">' +
        '<div class="card"><div class="card-head"><h2>近 7 日呼救趋势</h2><span>' + esc(scope) + '</span></div><div class="card-body"><div class="trend">' + trend + '</div></div></div>' +
        '<div class="card"><div class="card-head"><h2>告警与待办</h2><span>' + d.alarms.length + ' 项</span></div><div class="card-body" style="padding-top:4px;padding-bottom:6px">' + alarms + '</div></div>' +
      '</div>' +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h2>最近急救事件</h2><button class="ghost" data-act="goto" data-panel="incidents">查看全部</button></div>' +
        '<table><thead><tr><th>事件</th><th>辖区 / 症状</th><th>状态</th><th>车辆</th><th>创建时间</th></tr></thead><tbody>' + recent + '</tbody></table></div>' +
      '<div class="grid3" style="margin-top:14px">' +
        '<div class="card"><div class="card-head"><h2>车辆资源</h2><span>共 ' + d.vehicles.total + ' 台</span></div><div class="card-body">' +
          [['巡逻中', d.vehicles.patrol], ['出警中', d.vehicles.dispatching], ['现场处置', d.vehicles.onScene], ['充电中', d.vehicles.charging], ['低电量', d.vehicles.lowBattery]]
            .map((x) => '<div class="kv"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('') + '</div></div>' +
        '<div class="card"><div class="card-head"><h2>志愿者</h2><span>共 ' + d.volunteers.total + ' 人</span></div><div class="card-body">' +
          [['在线', d.volunteers.online], ['值守中', d.volunteers.onDuty], ['待审核', d.volunteers.pending], ['总人数', d.volunteers.total]]
            .map((x) => '<div class="kv"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('') + '</div></div>' +
        '<div class="card"><div class="card-head"><h2>AED 设备</h2><span>共 ' + d.aeds.total + ' 台</span></div><div class="card-body">' +
          [['正常', d.aeds.normal], ['待巡检', d.aeds.pending], ['故障', d.aeds.fault], ['超期未巡检', d.aeds.stale], ['电极片将到期', d.aeds.expiring]]
            .map((x) => '<div class="kv"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('') + '</div></div>' +
      '</div>';
  }

  /* ---------------- 事件 ---------------- */
  async function renderIncidents() {
    await getPlaces();
    const f = state.filters.incidents;
    const qs = new URLSearchParams();
    if (f.status) qs.set('status', f.status);
    if (f.placeId) qs.set('placeId', f.placeId);
    if (f.q) qs.set('q', f.q);
    qs.set('page', f.page);
    qs.set('pageSize', 20);
    const d = await api('/admin/incidents?' + qs.toString());
    const rows = d.items.length ? d.items.map((i) => {
      const ops = ['<button class="act" data-act="incident-detail" data-id="' + esc(i.id) + '">详情</button>'];
      if (has('incident.dispatch') && ['created', 'dispatched'].includes(i.status)) {
        ops.push('<button class="act" data-act="incident-dispatch" data-id="' + esc(i.id) + '">派车</button>');
      }
      if (has('incident.close') && ['dispatched', 'enroute', 'arrived'].includes(i.status)) {
        ops.push('<button class="act" data-act="incident-close" data-id="' + esc(i.id) + '">结案</button>');
      }
      return '<tr><td><b>' + esc(i.publicNo) + '</b><span class="sub">' + fmt(i.createdAt, true) + '</span></td>' +
        '<td>' + esc(i.place) + '</td><td>' + esc((i.symptoms || []).join(' / ') || '—') + '</td>' +
        '<td>' + esc(i.contact.name || '—') + '<span class="sub">' + esc(i.contact.phone || '') + '</span></td>' +
        '<td>' + pill(i.status) + '</td>' +
        '<td>' + (i.dispatch && i.dispatch.vehicle ? esc(i.dispatch.vehicle.name) + (i.dispatch.etaMinutes ? '<span class="sub">ETA ' + i.dispatch.etaMinutes + ' 分钟</span>' : '') : '—') + '</td>' +
        '<td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="empty">没有符合条件的事件</td></tr>';
    const totalPages = Math.max(1, Math.ceil(d.total / d.pageSize));
    view().innerHTML =
      '<div class="card"><div class="toolbar">' +
        '<input class="grow" id="incQ" data-filter="incident-q" placeholder="搜索编号 / 联系人 / 电话" value="' + esc(f.q) + '" />' +
        '<select data-filter="incident-status">' + options([{ value: '', label: '全部状态' }, { value: 'created', label: '待派车' }, { value: 'dispatched', label: '已派车' }, { value: 'enroute', label: '前往中' }, { value: 'arrived', label: '已到达' }, { value: 'closed', label: '已结案' }, { value: 'cancelled', label: '已取消' }], f.status) + '</select>' +
        '<select data-filter="incident-place">' + placeOptions(f.placeId, true) + '</select>' +
        '<div class="spacer"></div>' +
        (has('incident.export') ? '<button class="ghost" data-act="export-incidents">导出 CSV</button>' : '') +
      '</div>' +
      '<table><thead><tr><th>事件编号</th><th>辖区</th><th>症状</th><th>联系人</th><th>状态</th><th>车辆</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pager"><span>共 ' + d.total + ' 条 · 第 ' + d.page + '/' + totalPages + ' 页</span><div class="btns">' +
        '<button class="act" data-act="page" data-dir="-1" ' + (f.page <= 1 ? 'disabled' : '') + '>上一页</button>' +
        '<button class="act" data-act="page" data-dir="1" ' + (f.page >= totalPages ? 'disabled' : '') + '>下一页</button></div></div></div>';
  }

  async function incidentDetail(id) {
    const d = await api('/admin/incidents/' + encodeURIComponent(id));
    const timeline = (d.timeline || []).map((t) => {
      const labels = { created: '创建呼救', dispatched: '已派车', arrived: '车辆到达', closed: '事件结案', cancelled: '事件取消', note: '调度备注', alerted: '已通知 500 米救护员', alert_escalated: '无人响应，扩大至 2 公里', responded: '救护员响应', declined: '救护员无法前往', call: '发起通话' };
      let detail = '';
      if (t.payload && t.payload.vehicle) detail = '车辆：' + t.payload.vehicle + '，预计 ' + t.payload.eta + ' 分钟';
      else if (t.payload && t.payload.from) detail = t.payload.from + ' → ' + t.payload.to + (t.payload.purpose ? '（' + t.payload.purpose + '）' : '');
      else if (t.payload && t.payload.name && t.type === 'responded') detail = t.payload.name + ' 已接警';
      else if (t.payload && t.payload.name && t.type === 'declined') detail = t.payload.name + ' 反馈无法前往' + (t.payload.reason ? '：' + t.payload.reason : '');
      else detail = t.payload && t.payload.note ? t.payload.note : (t.payload && t.payload.reason ? t.payload.reason : '');
      return '<div class="tl-item"><b>' + esc(labels[t.type] || t.type) + '</b><span>' + fmt(t.at, true) + '</span>' + (detail ? '<p>' + esc(detail) + '</p>' : '') + '</div>';
    }).join('');
    const vehOptions = [{ value: '', label: '自动选择最近车辆' }].concat((d.options.vehicles || []).map((v) => ({ value: v.id, label: v.name + ' · 电量 ' + v.battery + '%' })));
    const volOptions = [{ value: '', label: '不指派志愿者' }].concat((d.options.volunteers || []).map((v) => ({ value: v.id, label: v.name + ' · ' + v.level })));
    const canDispatch = has('incident.dispatch') && ['created', 'dispatched'].includes(d.status);
    const canClose = has('incident.close') && ['created', 'dispatched', 'enroute', 'arrived'].includes(d.status);
    const body =
      '<div class="split">' +
        '<div>' +
          '<div class="kv"><span>事件编号</span><b>' + esc(d.publicNo) + '</b></div>' +
          '<div class="kv"><span>状态</span><b>' + pill(d.status) + '</b></div>' +
          '<div class="kv"><span>辖区</span><b>' + esc(d.place) + '</b></div>' +
          '<div class="kv"><span>联系人</span><b>' + esc(d.contact.name || '—') + ' ' + esc(d.contact.phone || '') + '</b></div>' +
          '<div class="kv"><span>症状</span><b>' + esc((d.symptoms || []).join(' / ') || '—') + '</b></div>' +
          '<div class="kv"><span>位置</span><b>' + (d.location.lat ? d.location.lat.toFixed(5) + ', ' + d.location.lng.toFixed(5) : '—') + '</b></div>' +
          '<div class="kv"><span>呼救人</span><b>' + esc(d.reporter ? d.reporter.name : '—') + '</b></div>' +
          '<div class="kv"><span>首位响应</span><b>' + (d.responder ? esc(d.responder.name) + '<span class="sub">' + fmt(d.responderAt, true) + '</span>' : '等待响应') + '</b></div>' +
          '<div class="kv"><span>响应人数</span><b>' + ((d.responses || []).length + ' 人响应 · ' + (d.declines || []).length + ' 人无法前往') + '</b></div>' +
          '<div class="kv"><span>响应时长</span><b>' + (d.durationMinutes !== null ? d.durationMinutes + ' 分钟' : '进行中') + '</b></div>' +
          ((d.calls || []).length ? '<div class="kv"><span>最近通话</span><b>' + (d.calls || []).slice(0, 2).map((c) => esc(c.callerName + ' → ' + c.calleeName) + '<span class="sub">' + fmt(c.at, true) + '</span>').join('') + '</b></div>' : '') +
        '</div>' +
        '<div>' +
          '<div class="card" style="margin:0"><div class="card-head"><h2>处置动作</h2></div><div class="card-body">' +
            (canDispatch ? '<div class="field"><label>指派车辆</label><select id="dspVehicle">' + options(vehOptions, d.dispatch && d.dispatch.vehicle ? d.dispatch.vehicle.id : '') + '</select></div>' +
              '<div class="field"><label>指派志愿者</label><select id="dspVol">' + options(volOptions, d.dispatch && d.dispatch.volunteer ? d.dispatch.volunteer.id : '') + '</select></div>' +
              '<button class="primary" style="width:100%" data-act="do-dispatch" data-id="' + esc(d.id) + '">确认派车</button><div class="divider"></div>' : '') +
            (canClose ? '<div class="field"><label>备注（可选）</label><textarea id="incNote" placeholder="现场情况、处置结果…"></textarea></div>' +
              '<div style="display:flex;gap:8px"><button class="primary" style="flex:1" data-act="do-close" data-id="' + esc(d.id) + '">结案</button>' +
              '<button class="danger-btn" style="flex:1" data-act="do-cancel" data-id="' + esc(d.id) + '">取消事件</button></div>' : '') +
            (d.contact && d.contact.phone ? '<div class="divider"></div><button class="primary" style="width:100%" data-act="incident-call" data-id="' + esc(d.id) + '" data-phone="' + esc(d.contact.phone) + '">📞 呼叫求救者 ' + esc(d.contact.phone) + '</button>' : '') +
            '<div class="divider"></div><button class="ghost" style="width:100%" data-act="incident-note" data-id="' + esc(d.id) + '">添加调度备注</button>' +
          '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="divider"></div><div class="card-head" style="padding:0 0 10px"><h2 style="font-size:12px">处置时间线</h2></div>' +
      '<div class="timeline">' + (timeline || '<div class="empty">暂无记录</div>') + '</div>';
    openModal('事件详情 · ' + d.publicNo, body, '<button class="ghost" data-act="modal-close">关闭</button>', true);
  }

  /* ---------------- 地图 ---------------- */
  const MAP_COLORS = { incident: '#E64332', vehicle: '#3B82F6', aed: '#2BB86D' };
  const MAP_STATUS = {
    created: '待派车', dispatched: '已派车', enroute: '前往中', arrived: '已到达', closed: '已结案', cancelled: '已取消',
    patrol: '巡逻中', idle: '待命', charging: '充电中', dispatching: '出警中', on_scene: '现场处置',
    normal: '正常', pending: '待巡检', fault: '故障'
  };
  function statusLabel(s) { return MAP_STATUS[s] || s || '—'; }

  function destroyMap() {
    if (state.map) {
      try { state.map.destroy(); } catch (e) { /* ignore */ }
      state.map = null;
    }
    state.mapObjects = [];
    state.mapPoints = [];
    state.mapInfo = null;
  }

  function loadAMap(key, securityCode) {
    if (window.AMap) return Promise.resolve(window.AMap);
    if (state.amapPromise) return state.amapPromise;
    window._AMapSecurityConfig = { securityJsCode: securityCode || '' };
    state.amapPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://webapi.amap.com/maps?v=2.0&key=' + encodeURIComponent(key) + '&plugin=AMap.Scale,AMap.ToolBar,AMap.Geocoder';
      s.onload = () => resolve(window.AMap);
      s.onerror = () => { state.amapPromise = null; reject(new Error('高德地图脚本加载失败，请检查 Key、安全密钥与域名白名单')); };
      document.head.appendChild(s);
    });
    return state.amapPromise;
  }

  async function geocodeAddress(address, city) {
    if (!address) throw new Error('请先填写地址或区域');
    const cfg = await api('/admin/map-config');
    if (!cfg.key) throw new Error('请先在系统设置中配置高德地图 Key');
    const AMap = await loadAMap(cfg.key, cfg.securityCode);
    return new Promise((resolve, reject) => {
      const geocoder = new AMap.Geocoder({ city: city || '石家庄' });
      geocoder.getLocation(address, (status, result) => {
        if (status === 'complete' && result.geocodes && result.geocodes.length) {
          const g = result.geocodes[0];
          resolve({ lat: Number(g.location.lat), lng: Number(g.location.lng), formatted: g.formattedAddress });
        } else {
          reject(new Error('未找到该地址的坐标，请补充更精确的地址'));
        }
      });
    });
  }

  function pinSvg(color) {
    return '<div style="width:30px;height:38px;filter:drop-shadow(0 4px 7px rgba(0,0,0,.45))">' +
      '<svg width="30" height="38" viewBox="0 0 30 38" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M15 1.5C7.4 1.5 1.5 7.4 1.5 15c0 9.9 13.5 21.5 13.5 21.5S28.5 24.9 28.5 15C28.5 7.4 22.6 1.5 15 1.5z" fill="' + color + '" stroke="#fff" stroke-width="2"/>' +
      '<circle cx="15" cy="15" r="5.2" fill="#fff"/></svg></div>';
  }

  function infoHtml(p) {
    const color = MAP_COLORS[p.kind];
    return '<div style="min-width:220px;max-width:300px;background:#121822;border:1px solid #334052;border-radius:12px;padding:12px 14px;color:#E9EEF6;font-size:12px;line-height:1.75;box-shadow:0 14px 34px rgba(0,0,0,.55)">' +
      '<div style="display:flex;align-items:center;gap:7px"><span style="width:9px;height:9px;border-radius:50%;background:' + color + ';flex:none"></span>' +
      '<b style="font-size:13px;color:#fff">' + esc(p.name) + '</b></div>' +
      '<div style="color:#9AA7BA;margin-top:5px">' + esc(p.sub) + '</div>' +
      (p.extra ? '<div style="color:#9AA7BA;margin-top:2px">' + esc(p.extra) + '</div>' : '') +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:9px">' +
      '<span style="display:inline-block;padding:2px 9px;border-radius:999px;background:' + color + '22;color:' + color + ';font-size:10px">' + esc(statusLabel(p.status)) + '</span>' +
      '<span style="color:#6B788C;font-size:10px">' + p.lng.toFixed(5) + ', ' + p.lat.toFixed(5) + '</span></div></div>';
  }

  function buildMapPoints(active, vehicles, aeds) {
    const points = [];
    active.forEach((i) => {
      const lng = i.location && i.location.lng;
      const lat = i.location && i.location.lat;
      if (typeof lng !== 'number' || typeof lat !== 'number' || (!lng && !lat)) return;
      points.push({
        kind: 'incident', id: i.id, name: i.publicNo,
        sub: i.place + ' · ' + ((i.symptoms || []).join('/') || '呼救'),
        extra: (i.contact.name || '') + ' ' + (i.contact.phone || '') + ' · ' + fmt(i.createdAt),
        status: i.status, lng, lat
      });
    });
    vehicles.items.forEach((v) => {
      const lng = v.location.lng;
      const lat = v.location.lat;
      if (typeof lng !== 'number' || typeof lat !== 'number' || (!lng && !lat)) return;
      points.push({
        kind: 'vehicle', id: v.id, name: v.name,
        sub: '电量 ' + v.battery + '% · ' + statusLabel(v.status),
        extra: v.place + (v.zone ? ' · ' + v.zone : ''),
        status: v.status, lng, lat
      });
    });
    aeds.items.forEach((a) => {
      const lng = a.location.lng;
      const lat = a.location.lat;
      if (typeof lng !== 'number' || typeof lat !== 'number' || (!lng && !lat)) return;
      points.push({
        kind: 'aed', id: a.id, name: a.name,
        sub: a.address || a.place, extra: (a.hours || '') + (a.manager ? ' · ' + a.manager : ''),
        status: a.status, lng, lat
      });
    });
    return points;
  }

  function mapKindOn(kind) {
    if (!state.mapKinds) state.mapKinds = { incident: true, vehicle: true, aed: true };
    return state.mapKinds[kind] !== false;
  }

  function updateMapVisibility() {
    if (state.mapObjects) {
      state.mapObjects.forEach((o) => {
        const visible = mapKindOn(o.point.kind);
        if (visible) { o.marker.show(); o.label.show(); } else { o.marker.hide(); o.label.hide(); }
      });
    }
    document.querySelectorAll('.map-point').forEach((el) => {
      el.style.display = mapKindOn(el.dataset.kind) ? '' : 'none';
    });
    const allOn = mapKindOn('incident') && mapKindOn('vehicle') && mapKindOn('aed');
    document.querySelectorAll('.chip[data-kind]').forEach((c) => {
      const k = c.dataset.kind;
      c.classList.toggle('on', k === 'all' ? allOn : mapKindOn(k));
    });
  }

  function openMapPoint(p) {
    if (!state.map || !state.mapInfo) return;
    state.mapInfo.setContent(infoHtml(p));
    state.mapInfo.open(state.map, [p.lng, p.lat]);
  }

  async function renderMap() {
    const [cfg, incidents, vehicles, aeds] = await Promise.all([
      api('/admin/map-config'), api('/admin/incidents?pageSize=100'), api('/admin/vehicles'), api('/admin/aeds')
    ]);
    const active = incidents.items.filter((i) => ACTIVE.includes(i.status));
    const points = buildMapPoints(active, vehicles, aeds);
    state.mapPoints = points;
    if (!state.mapKinds) state.mapKinds = { incident: true, vehicle: true, aed: true };
    const counts = { incident: 0, vehicle: 0, aed: 0 };
    points.forEach((p) => { counts[p.kind] += 1; });
    const chips = '<button class="chip' + (mapKindOn('incident') && mapKindOn('vehicle') && mapKindOn('aed') ? ' on' : '') + '" data-act="map-toggle" data-kind="all">全部<em>' + points.length + '</em></button>' +
      '<button class="chip' + (mapKindOn('incident') ? ' on' : '') + '" data-act="map-toggle" data-kind="incident">事件<em>' + counts.incident + '</em></button>' +
      '<button class="chip' + (mapKindOn('vehicle') ? ' on' : '') + '" data-act="map-toggle" data-kind="vehicle">车辆<em>' + counts.vehicle + '</em></button>' +
      '<button class="chip' + (mapKindOn('aed') ? ' on' : '') + '" data-act="map-toggle" data-kind="aed">AED<em>' + counts.aed + '</em></button>';

    if (!cfg.key) {
      view().innerHTML = '<div class="card"><div class="card-head"><h2>地图态势</h2><span>高德地图</span></div>' +
        '<div class="map-wrap"><div class="map-empty"><b>尚未配置高德地图 Key</b>' +
        '<p>在系统设置中填写高德开放平台 Web 端 JS API Key 与安全密钥后，这里会显示事件、车辆和 AED 的真实点位。</p>' +
        (has('setting.manage') ? '<button class="primary" data-act="goto" data-panel="settings">去系统设置</button>' : '') +
        '</div></div></div>';
      return;
    }

    const list = points.length ? points.map((p) =>
      '<div class="map-point" data-act="map-focus" data-kind="' + p.kind + '" data-id="' + esc(p.id) + '">' +
      '<i class="dot" style="background:' + MAP_COLORS[p.kind] + '"></i>' +
      '<div class="mp-body"><b>' + esc(p.name) + '</b><span>' + esc(p.sub) + '</span>' +
      '<em>' + p.lng.toFixed(5) + ', ' + p.lat.toFixed(5) + '</em></div>' +
      '<span class="pill ' + (p.kind === 'incident' ? 'bad' : p.kind === 'aed' ? 'ok' : 'info') + '">' + esc(statusLabel(p.status)) + '</span></div>'
    ).join('') : '<div class="empty">暂无带坐标的点位</div>';

    view().innerHTML = '<div class="map-layout">' +
      '<div class="card map-main"><div class="toolbar map-toolbar"><div class="chips">' + chips + '</div><div class="spacer"></div>' +
        '<button class="ghost" data-act="map-refit">重置视野</button></div>' +
        '<div class="map-wrap"><div id="mapCanvas"></div>' +
          '<div class="map-legend"><span><i style="background:#E64332"></i>急救事件</span><span><i style="background:#3B82F6"></i>车辆</span><span><i style="background:#2BB86D"></i>AED</span></div>' +
        '</div></div>' +
      '<div class="card map-side"><div class="card-head"><h2>点位列表</h2><span>' + points.length + ' 个</span></div><div class="map-points">' + list + '</div></div>' +
      '</div>';

    try {
      const AMap = await loadAMap(cfg.key, cfg.securityCode);
      const first = points[0];
      const map = new AMap.Map('mapCanvas', {
        zoom: 12, center: first ? [first.lng, first.lat] : [114.514, 38.042],
        viewMode: '2D', mapStyle: 'amap://styles/darkblue', resizeEnable: true
      });
      state.map = map;
      map.addControl(new AMap.Scale());
      const info = new AMap.InfoWindow({ isCustom: true, offset: new AMap.Pixel(0, -46), closeWhenClickMap: true, autoMove: true });
      state.mapInfo = info;
      state.mapObjects = [];
      points.forEach((p) => {
        const marker = new AMap.Marker({
          position: [p.lng, p.lat], title: p.name, anchor: 'bottom-center', zIndex: p.kind === 'incident' ? 130 : 120,
          content: pinSvg(MAP_COLORS[p.kind])
        });
        marker.on('click', () => openMapPoint(p));
        const label = new AMap.Text({
          text: p.name, position: [p.lng, p.lat], anchor: 'top-center',
          offset: new AMap.Pixel(0, 3), zIndex: 140,
          style: {
            'background-color': 'rgba(10,13,19,.86)', 'border': '1px solid rgba(255,255,255,.22)',
            'border-radius': '4px', 'padding': '2px 6px', 'color': '#E9EEF6',
            'font-size': '10px', 'white-space': 'nowrap', 'box-shadow': '0 2px 8px rgba(0,0,0,.4)'
          }
        });
        label.on('click', () => openMapPoint(p));
        map.add([marker, label]);
        state.mapObjects.push({ point: p, marker, label });
      });
      const visible = state.mapObjects.filter((o) => mapKindOn(o.point.kind));
      if (visible.length === 1) map.setZoomAndCenter(15, [visible[0].point.lng, visible[0].point.lat]);
      else if (visible.length > 1) map.setFitView(visible.map((o) => o.marker), false, [80, 80, 80, 80]);
      updateMapVisibility();
    } catch (e) {
      const box = document.querySelector('.map-wrap');
      if (box) box.innerHTML = '<div class="map-empty"><b>地图加载失败</b><p>' + esc(e.message) + '</p><button class="ghost" data-act="refresh-map">重试</button></div>';
    }
  }

  /* ---------------- 车辆 ---------------- */
  async function renderVehicles() {
    await getPlaces();
    const f = state.filters.vehicles;
    const d = await api('/admin/vehicles' + (f.placeId ? '?placeId=' + encodeURIComponent(f.placeId) : ''));
    const rows = d.items.length ? d.items.map((v) => {
      const gear = Object.entries(v.supplies || {}).filter(([, n]) => n > 0)
        .map(([k, n]) => ({ aed: 'AED', oxygen: '氧气', bandage: '止血包', stretcher: '担架', kit: '药箱' }[k] || k) + '×' + n).join(' · ');
      const ops = [];
      if (has('vehicle.command')) {
        ops.push('<button class="act" data-act="vehicle-command" data-id="' + esc(v.id) + '" data-cmd="' + (v.status === 'charging' ? 'recall' : 'charge') + '">' + (v.status === 'charging' ? '结束充电' : '去充电') + '</button>');
      }
      if (has('vehicle.edit')) {
        ops.push('<button class="act" data-act="vehicle-edit" data-id="' + esc(v.id) + '">编辑</button>');
        ops.push('<button class="act" data-act="vehicle-position" data-id="' + esc(v.id) + '">定位</button>');
        ops.push('<button class="act danger" data-act="vehicle-delete" data-id="' + esc(v.id) + '">删除</button>');
      }
      return '<tr><td><b>' + esc(v.name) + '</b><span class="sub">' + esc(v.model || '') + '</span></td>' +
        '<td>' + esc(v.place) + '<span class="sub">' + esc(v.zone || '') + '</span></td>' +
        '<td>' + pill(v.status) + '</td>' +
        '<td>' + v.battery + '%' + (v.battery <= 40 ? '<span class="sub" style="color:#FFC46B">低于 40%</span>' : '') + '</td>' +
        '<td class="sub">' + esc(gear || '—') + '</td>' +
        '<td class="sub">' + (v.location.lat ? v.location.lat.toFixed(4) + ', ' + v.location.lng.toFixed(4) : '—') + '</td>' +
        '<td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="empty">暂无车辆</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<select data-filter="vehicle-place">' + placeOptions(f.placeId, true) + '</select>' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.items.length + ' 台</span>' +
      (has('vehicle.edit') ? '<button class="primary" data-act="vehicle-add">新增车辆</button>' : '') +
      '</div><table><thead><tr><th>车辆</th><th>辖区 / 区域</th><th>状态</th><th>电量</th><th>随车物资</th><th>位置</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function vehicleModal(v) {
    const isNew = !v;
    const item = v || { name: '', model: '', placeId: '', status: 'patrol', battery: 100, lat: '', lng: '', range: 80, zone: '', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } };
    const s = item.supplies || {};
    const body = '<div class="form-grid">' +
      field('车辆名称', '<input id="vName" value="' + esc(item.name) + '" />') +
      field('车型', '<input id="vModel" value="' + esc(item.model || '') + '" />') +
      field('所属辖区', '<select id="vPlace">' + placeOptions(item.placeId, false) + '</select>') +
      field('状态', '<select id="vStatus">' + options([{ value: 'patrol', label: '巡逻中' }, { value: 'idle', label: '待命' }, { value: 'charging', label: '充电中' }, { value: 'dispatching', label: '出警中' }, { value: 'on_scene', label: '现场处置' }], item.status) + '</select>') +
      field('电量 %', '<input id="vBattery" type="number" min="0" max="100" value="' + esc(item.battery) + '" />') +
      field('续航 km', '<input id="vRange" type="number" min="0" value="' + esc(item.range || 0) + '" />') +
      field('纬度', '<input id="vLat" type="number" step="0.000001" value="' + esc(item.lat === null || item.lat === undefined ? '' : item.lat) + '" />') +
      field('经度', '<input id="vLng" type="number" step="0.000001" value="' + esc(item.lng === null || item.lng === undefined ? '' : item.lng) + '" />') +
      '<div class="full">' + field('巡逻区域', '<input id="vZone" value="' + esc(item.zone || '') + '" />') +
      '<button class="ghost" id="vGeo" style="margin-top:7px;width:100%">按区域解析坐标</button></div>' +
      '<div class="full"><label class="subtle">随车物资</label><div class="checks" style="margin-top:6px">' +
        [['aed', 'AED'], ['oxygen', '氧气瓶'], ['bandage', '止血包'], ['stretcher', '担架'], ['kit', '急救药箱']].map(([k, label]) =>
          '<label>' + label + ' <input style="width:64px;height:32px;border-radius:7px;border:1px solid #232C3A;background:#0D141D;color:#E9EEF6;padding:0 8px" id="vSup_' + k + '" type="number" min="0" value="' + esc(s[k] || 0) + '" /></label>'
        ).join('') + '</div></div>' +
      '</div>';
    openModal(isNew ? '新增车辆' : '编辑车辆', body,
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="vSave">保存</button>');
    $('#vSave').onclick = async () => {
      const payload = {
        name: $('#vName').value.trim(), model: $('#vModel').value.trim(), placeId: $('#vPlace').value,
        status: $('#vStatus').value, battery: Number($('#vBattery').value), range: Number($('#vRange').value),
        lat: $('#vLat').value === '' ? null : Number($('#vLat').value),
        lng: $('#vLng').value === '' ? null : Number($('#vLng').value),
        zone: $('#vZone').value.trim(),
        supplies: { aed: Number($('#vSup_aed').value) || 0, oxygen: Number($('#vSup_oxygen').value) || 0, bandage: Number($('#vSup_bandage').value) || 0, stretcher: Number($('#vSup_stretcher').value) || 0, kit: Number($('#vSup_kit').value) || 0 }
      };
      if (!payload.name || !payload.placeId) { toast('请填写车辆名称并选择辖区'); return; }
      try {
        if (isNew) await api('/admin/vehicles', { method: 'POST', body: payload });
        else await api('/admin/vehicles/' + encodeURIComponent(v.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); renderVehicles();
      } catch (e) { toast(e.message); }
    };
    $('#vGeo').onclick = async () => {
      try {
        const place = placeName($('#vPlace').value);
        const zone = $('#vZone').value.trim();
        const r = await geocodeAddress((place ? place + ' ' : '') + zone, '石家庄');
        $('#vLat').value = r.lat;
        $('#vLng').value = r.lng;
        toast('已解析：' + r.formatted);
      } catch (e) { toast(e.message); }
    };
  }

  function positionModal(v) {
    openModal('更新车辆位置 · ' + v.name,
      '<div class="form-grid">' + field('纬度', '<input id="pLat" type="number" step="0.000001" value="' + esc(v.location.lat || '') + '" />') +
      field('经度', '<input id="pLng" type="number" step="0.000001" value="' + esc(v.location.lng || '') + '" />') +
      field('电量 %', '<input id="pBattery" type="number" min="0" max="100" value="' + esc(v.battery) + '" />') + '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="pSave">保存位置</button>');
    $('#pSave').onclick = async () => {
      try {
        await api('/admin/vehicles/' + encodeURIComponent(v.id) + '/position', {
          method: 'POST', body: { lat: Number($('#pLat').value), lng: Number($('#pLng').value), battery: Number($('#pBattery').value), source: 'manual' }
        });
        toast('位置已更新'); closeModal(); renderVehicles();
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------------- 志愿者 ---------------- */
  async function renderVolunteers() {
    await getPlaces();
    const f = state.filters.volunteers;
    const qs = new URLSearchParams();
    if (f.pending) qs.set('pending', f.pending);
    if (f.placeId) qs.set('placeId', f.placeId);
    const d = await api('/admin/volunteers?' + qs.toString());
    const rows = d.items.length ? d.items.map((v) => {
      const ops = [];
      if (v.pending && has('volunteer.verify')) {
        ops.push('<button class="act" data-act="vol-approve" data-id="' + esc(v.id) + '">通过</button>');
        ops.push('<button class="act danger" data-act="vol-reject" data-id="' + esc(v.id) + '">驳回</button>');
      }
      if (has('volunteer.edit')) ops.push('<button class="act" data-act="vol-edit" data-id="' + esc(v.id) + '">编辑</button>');
      return '<tr><td><b>' + esc(v.name) + '</b><span class="sub">' + esc(v.phone || v.email || '') + '</span></td>' +
        '<td>' + esc(v.place) + '</td><td>' + esc(v.level) + '<span class="sub">' + esc((v.certs || []).join(' · ')) + '</span></td>' +
        '<td>' + v.hours + ' h</td><td>' + pill(v.pending ? 'pending' : v.status) + (v.duty ? '<span class="sub">值守中</span>' : '') + '</td>' +
        '<td>' + (ops.join('') || '<span class="subtle">—</span>') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="empty">暂无志愿者</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<select data-filter="vol-pending">' + options([{ value: '', label: '全部志愿者' }, { value: '1', label: '待审核' }], f.pending) + '</select>' +
      '<select data-filter="vol-place">' + placeOptions(f.placeId, true) + '</select>' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.items.length + ' 人 · 待审核 ' + d.items.filter((x) => x.pending).length + '</span></div>' +
      '<table><thead><tr><th>志愿者</th><th>辖区</th><th>等级 / 证书</th><th>服务时长</th><th>状态</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function volunteerEditModal(v) {
    openModal('编辑志愿者 · ' + v.name,
      '<div class="form-grid">' + field('等级', '<input id="volLevel" value="' + esc(v.level) + '" />') +
      field('状态', '<select id="volStatus">' + options([{ value: 'online', label: '在线' }, { value: 'offline', label: '离线' }, { value: 'rejected', label: '未通过' }], v.status) + '</select>') +
      '<div class="full">' + field('证书（逗号分隔）', '<input id="volCerts" value="' + esc((v.certs || []).join(',')) + '" />') + '</div>' +
      '<div class="full checks"><label><input type="checkbox" id="volDuty" ' + (v.duty ? 'checked' : '') + '/> 值守中</label>' +
      '<label><input type="checkbox" id="volPending" ' + (v.pending ? 'checked' : '') + '/> 待审核</label></div></div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="volSave">保存</button>');
    $('#volSave').onclick = async () => {
      try {
        await api('/admin/volunteers/' + encodeURIComponent(v.id), {
          method: 'PUT', body: {
            level: $('#volLevel').value.trim(), status: $('#volStatus').value,
            certs: $('#volCerts').value.split(',').map((x) => x.trim()).filter(Boolean),
            duty: $('#volDuty').checked, pending: $('#volPending').checked
          }
        });
        toast('已保存'); closeModal(); renderVolunteers();
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------------- 任务 ---------------- */
  async function renderTasks() {
    await getPlaces();
    const f = state.filters.tasks;
    const qs = new URLSearchParams();
    if (f.placeId) qs.set('placeId', f.placeId);
    if (f.status) qs.set('status', f.status);
    const d = await api('/admin/tasks?' + qs.toString());
    const rows = d.items.length ? d.items.map((t) => {
      const ops = ['<button class="act" data-act="task-assignments" data-id="' + esc(t.id) + '">报名</button>'];
      if (has('task.manage')) {
        ops.push('<button class="act" data-act="task-edit" data-id="' + esc(t.id) + '">编辑</button>');
        ops.push('<button class="act danger" data-act="task-delete" data-id="' + esc(t.id) + '">删除</button>');
      }
      return '<tr><td><b>' + esc(t.title) + '</b><span class="sub">' + esc(t.description || '') + '</span></td>' +
        '<td>' + esc(t.place) + '</td><td class="sub">' + fmt(t.start) + '<br/>' + fmt(t.end) + '</td>' +
        '<td>' + t.assigned + ' / ' + t.needCount + '</td><td>' + t.hours + ' h</td><td>' + pill(t.status) + '</td><td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="empty">暂无任务</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<select data-filter="task-place">' + placeOptions(f.placeId, true) + '</select>' +
      '<select data-filter="task-status">' + options([{ value: '', label: '全部状态' }, { value: 'open', label: '可报名' }, { value: 'completed', label: '已完成' }], f.status) + '</select>' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.items.length + ' 个任务</span>' +
      (has('task.manage') ? '<button class="primary" data-act="task-add">发布任务</button>' : '') +
      '</div><table><thead><tr><th>任务</th><th>辖区</th><th>时间</th><th>报名 / 需求</th><th>时长</th><th>状态</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function taskModal(t) {
    const isNew = !t;
    const item = t || { title: '', description: '', placeId: '', start: '', end: '', needCount: 1, hours: 1, status: 'open' };
    openModal(isNew ? '发布服务任务' : '编辑任务',
      '<div class="form-grid">' + field('任务标题', '<input id="tTitle" value="' + esc(item.title) + '" />') +
      field('所属辖区', '<select id="tPlace">' + placeOptions(item.placeId, false) + '</select>') +
      field('开始时间', '<input id="tStart" type="datetime-local" value="' + esc((item.start || '').slice(0, 16)) + '" />') +
      field('结束时间', '<input id="tEnd" type="datetime-local" value="' + esc((item.end || '').slice(0, 16)) + '" />') +
      field('需要人数', '<input id="tNeed" type="number" min="1" value="' + esc(item.needCount) + '" />') +
      field('服务时长 h', '<input id="tHours" type="number" min="0" step="0.5" value="' + esc(item.hours) + '" />') +
      field('状态', '<select id="tStatus">' + options([{ value: 'open', label: '可报名' }, { value: 'completed', label: '已完成' }], item.status) + '</select>') +
      '<div class="full">' + field('任务说明', '<textarea id="tDesc">' + esc(item.description || '') + '</textarea>') + '</div></div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="tSave">保存</button>');
    $('#tSave').onclick = async () => {
      const payload = {
        title: $('#tTitle').value.trim(), placeId: $('#tPlace').value,
        start: $('#tStart').value ? new Date($('#tStart').value).toISOString() : null,
        end: $('#tEnd').value ? new Date($('#tEnd').value).toISOString() : null,
        needCount: Number($('#tNeed').value), hours: Number($('#tHours').value),
        status: $('#tStatus').value, description: $('#tDesc').value.trim()
      };
      if (!payload.title || !payload.placeId) { toast('请填写标题并选择辖区'); return; }
      try {
        if (isNew) await api('/admin/tasks', { method: 'POST', body: payload });
        else await api('/admin/tasks/' + encodeURIComponent(t.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); renderTasks();
      } catch (e) { toast(e.message); }
    };
  }

  async function taskAssignments(t) {
    const d = await api('/admin/tasks/' + encodeURIComponent(t.id) + '/assignments');
    const rows = d.items.length ? d.items.map((a) =>
      '<tr><td><b>' + esc(a.name) + '</b><span class="sub">' + esc(a.phone || '') + '</span></td><td>' + pill(a.status) + '</td>' +
      '<td>' + fmt(a.acceptedAt) + '</td><td>' + fmt(a.checkinAt) + '</td><td>' + fmt(a.completedAt) + '</td><td>' + (a.hours || 0) + ' h</td></tr>'
    ).join('') : '<tr><td colspan="6" class="empty">还没有志愿者报名</td></tr>';
    openModal('任务报名 · ' + t.title,
      '<table><thead><tr><th>志愿者</th><th>状态</th><th>接单</th><th>签到</th><th>完成</th><th>时长</th></tr></thead><tbody>' + rows + '</tbody></table>',
      '<button class="ghost" data-act="modal-close">关闭</button>', true);
  }

  /* ---------------- AED ---------------- */
  async function renderAeds() {
    await getPlaces();
    const f = state.filters.aeds;
    const qs = new URLSearchParams();
    if (f.placeId) qs.set('placeId', f.placeId);
    if (f.status) qs.set('status', f.status);
    const d = await api('/admin/aeds?' + qs.toString());
    const rows = d.items.length ? d.items.map((a) => {
      const ops = [];
      if (has('aed.inspect')) ops.push('<button class="act" data-act="aed-inspect" data-id="' + esc(a.id) + '">巡检</button>');
      ops.push('<button class="act" data-act="aed-history" data-id="' + esc(a.id) + '">记录</button>');
      if (has('aed.edit')) {
        ops.push('<button class="act" data-act="aed-edit" data-id="' + esc(a.id) + '">编辑</button>');
        ops.push('<button class="act danger" data-act="aed-delete" data-id="' + esc(a.id) + '">删除</button>');
      }
      return '<tr><td><b>' + esc(a.name) + '</b><span class="sub">' + esc(a.manager || '') + '</span></td>' +
        '<td>' + esc(a.place) + '</td><td class="sub">' + esc(a.address || '') + '<br/>' + esc(a.hours || '') + '</td>' +
        '<td>' + pill(a.status) + '</td><td>' + (a.battery === null ? '—' : a.battery + '%') + '</td>' +
        '<td>' + esc(a.electrodeExpiry || '—') + '</td><td>' + esc(a.lastInspectionAt || '—') + '</td><td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">暂无 AED 设备</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<select data-filter="aed-place">' + placeOptions(f.placeId, true) + '</select>' +
      '<select data-filter="aed-status">' + options([{ value: '', label: '全部状态' }, { value: 'normal', label: '正常' }, { value: 'pending', label: '待巡检' }, { value: 'fault', label: '故障' }], f.status) + '</select>' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.items.length + ' 台</span>' +
      (has('aed.edit') ? '<button class="primary" data-act="aed-add">新增设备</button>' : '') +
      '</div><table><thead><tr><th>设备</th><th>辖区</th><th>位置 / 开放时间</th><th>状态</th><th>电量</th><th>电极片效期</th><th>最近巡检</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function aedModal(a) {
    const isNew = !a;
    const item = a || { name: '', placeId: '', address: '', hours: '', status: 'pending', battery: 100, electrodeExpiry: '', manager: '', location: { lat: '', lng: '' } };
    openModal(isNew ? '新增 AED' : '编辑 AED',
      '<div class="form-grid">' + field('设备名称', '<input id="aName" value="' + esc(item.name) + '" />') +
      field('所属辖区', '<select id="aPlace">' + placeOptions(item.placeId, false) + '</select>') +
      field('状态', '<select id="aStatus">' + options([{ value: 'normal', label: '正常' }, { value: 'pending', label: '待巡检' }, { value: 'fault', label: '故障' }], item.status) + '</select>') +
      field('电量 %', '<input id="aBattery" type="number" min="0" max="100" value="' + esc(item.battery) + '" />') +
      field('电极片效期 (YYYY-MM)', '<input id="aExpiry" value="' + esc(item.electrodeExpiry || '') + '" />') +
      field('管理员', '<input id="aManager" value="' + esc(item.manager || '') + '" />') +
      field('纬度', '<input id="aLat" type="number" step="0.000001" value="' + esc(item.location.lat || '') + '" />') +
      field('经度', '<input id="aLng" type="number" step="0.000001" value="' + esc(item.location.lng || '') + '" />') +
      '<div class="full">' + field('详细地址', '<input id="aAddress" value="' + esc(item.address || '') + '" />') +
      '<button class="ghost" id="aGeo" style="margin-top:7px;width:100%">按地址解析坐标</button></div>' +
      '<div class="full">' + field('可取用时间', '<input id="aHours" value="' + esc(item.hours || '') + '" />') + '</div></div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="aSave">保存</button>');
    $('#aSave').onclick = async () => {
      const payload = {
        name: $('#aName').value.trim(), placeId: $('#aPlace').value, status: $('#aStatus').value,
        battery: Number($('#aBattery').value), electrodeExpiry: $('#aExpiry').value.trim(),
        manager: $('#aManager').value.trim(), address: $('#aAddress').value.trim(), hours: $('#aHours').value.trim(),
        lat: $('#aLat').value === '' ? null : Number($('#aLat').value), lng: $('#aLng').value === '' ? null : Number($('#aLng').value)
      };
      if (!payload.name || !payload.placeId) { toast('请填写设备名称并选择辖区'); return; }
      try {
        if (isNew) await api('/admin/aeds', { method: 'POST', body: payload });
        else await api('/admin/aeds/' + encodeURIComponent(a.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); renderAeds();
      } catch (e) { toast(e.message); }
    };
    $('#aGeo').onclick = async () => {
      try {
        const place = placeName($('#aPlace').value);
        const address = $('#aAddress').value.trim();
        const r = await geocodeAddress((place ? place + ' ' : '') + address, '石家庄');
        $('#aLat').value = r.lat;
        $('#aLng').value = r.lng;
        toast('已解析：' + r.formatted);
      } catch (e) { toast(e.message); }
    };
  }

  function aedInspectModal(a) {
    openModal('记录巡检 · ' + a.name,
      '<div class="form-grid">' + field('巡检结果', '<select id="iResult"><option value="normal">正常</option><option value="fault">发现故障</option></select>') +
      '<div class="full checks" style="margin-top:8px">' +
        [['device_present', '设备在位'], ['battery_ok', '电量正常'], ['electrode_ok', '电极片有效'], ['access_clear', '取用通道畅通']]
          .map(([k, label]) => '<label><input type="checkbox" class="insp" value="' + k + '" checked/> ' + label + '</label>').join('') +
      '</div></div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="iSave">提交巡检</button>');
    $('#iSave').onclick = async () => {
      try {
        const items = Array.from(document.querySelectorAll('.insp:checked')).map((x) => x.value);
        await api('/admin/aeds/' + encodeURIComponent(a.id) + '/inspections', { method: 'POST', body: { result: $('#iResult').value, items } });
        toast('巡检已记录'); closeModal(); renderAeds();
      } catch (e) { toast(e.message); }
    };
  }

  async function aedHistory(a) {
    const d = await api('/admin/aeds/' + encodeURIComponent(a.id) + '/inspections');
    const rows = d.items.length ? d.items.map((i) =>
      '<tr><td>' + fmt(i.at, true) + '</td><td>' + pill(i.result === 'fault' ? 'fault' : 'normal') + '</td><td class="sub">' + esc((i.items || []).join(' · ')) + '</td><td>' + esc(i.volunteer || '—') + '</td></tr>'
    ).join('') : '<tr><td colspan="4" class="empty">暂无巡检记录</td></tr>';
    openModal('巡检记录 · ' + a.name,
      '<table><thead><tr><th>时间</th><th>结果</th><th>检查项</th><th>巡检人</th></tr></thead><tbody>' + rows + '</tbody></table>',
      '<button class="ghost" data-act="modal-close">关闭</button>', true);
  }

  /* ---------------- 智能设备 ---------------- */
  const DEVICE_TYPES = [
    { value: 'wearable', label: '可穿戴设备' },
    { value: 'aed', label: 'AED 物联网' },
    { value: 'vehicle', label: '车载终端' },
    { value: 'gateway', label: '急救网关' }
  ];
  const DEVICE_STATUS = [
    { value: '', label: '全部状态' },
    { value: 'online', label: '在线' },
    { value: 'offline', label: '离线' },
    { value: 'alarm', label: '告警' },
    { value: 'maintenance', label: '维护中' }
  ];
  function deviceTypeLabel(type) {
    const t = DEVICE_TYPES.find((x) => x.value === type);
    return t ? t.label : type;
  }

  async function renderDevices() {
    await getPlaces();
    const f = state.filters.devices;
    const qs = new URLSearchParams();
    if (f.placeId) qs.set('placeId', f.placeId);
    if (f.type) qs.set('type', f.type);
    if (f.status) qs.set('status', f.status);
    const d = await api('/admin/devices?' + qs.toString());
    const rows = d.items.length ? d.items.map((x) => {
      const ops = ['<button class="act" data-act="device-detail" data-id="' + esc(x.id) + '">详情</button>'];
      if (has('device.manage')) {
        ops.push('<button class="act" data-act="device-edit" data-id="' + esc(x.id) + '">编辑</button>');
        ops.push('<button class="act danger" data-act="device-delete" data-id="' + esc(x.id) + '">删除</button>');
      }
      return '<tr><td><b>' + esc(x.name) + '</b><span class="sub">' + esc(x.model || x.id) + ' · ' + esc(x.serialNo || '无序列号') + '</span></td>' +
        '<td>' + esc(x.place || '—') + '</td><td>' + esc(deviceTypeLabel(x.type)) + '</td>' +
        '<td>' + pill(x.status) + '</td><td>' + (x.battery === null || x.battery === undefined ? '—' : x.battery + '%') + '</td>' +
        '<td>' + (x.ownerName ? esc(x.ownerName) : '<span class="sub">未绑定</span>') + '</td>' +
        '<td>' + esc(fmt(x.lastSeenAt)) + '</td><td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">暂无智能设备</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<select data-filter="device-place">' + placeOptions(f.placeId, true) + '</select>' +
      '<select data-filter="device-type">' + options([{ value: '', label: '全部类型' }].concat(DEVICE_TYPES), f.type) + '</select>' +
      '<select data-filter="device-status">' + options(DEVICE_STATUS, f.status) + '</select>' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.items.length + ' 台</span>' +
      (has('device.manage') ? '<button class="primary" data-act="device-add">接入设备</button>' : '') +
      '</div><table><thead><tr><th>设备</th><th>辖区</th><th>类型</th><th>状态</th><th>电量</th><th>绑定用户</th><th>最近在线</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function deviceModal(x) {
    const isNew = !x;
    const item = x || { name: '', placeId: '', type: 'wearable', status: 'offline', battery: 100, model: '', serialNo: '', refId: '' };
    openModal(isNew ? '接入智能设备' : '编辑智能设备',
      '<div class="form-grid">' +
      field('设备名称', '<input id="dvName" value="' + esc(item.name) + '" placeholder="例如：陈小满的智能手表" />') +
      field('所属辖区', '<select id="dvPlace">' + placeOptions(item.placeId, false) + '</select>') +
      field('设备类型', '<select id="dvType">' + options(DEVICE_TYPES, item.type) + '</select>') +
      field('状态', '<select id="dvStatus">' + options(DEVICE_STATUS.slice(1), item.status) + '</select>') +
      field('电量 %', '<input id="dvBattery" type="number" min="0" max="100" value="' + esc(item.battery == null ? 100 : item.battery) + '" />') +
      field('型号', '<input id="dvModel" value="' + esc(item.model || '') + '" placeholder="HUAWEI Watch D" />') +
      field('序列号', '<input id="dvSerial" value="' + esc(item.serialNo || '') + '" placeholder="SN-XXXX" />') +
      field('关联资源 ID', '<input id="dvRef" value="' + esc(item.refId || '') + '" placeholder="AED / 车辆 ID（可选）" />') +
      '<div class="full note">接入后系统会生成设备绑定码与接入令牌。设备使用令牌向 <b>POST /api/v1/device-ingest</b> 上报遥测与告警。</div>' +
      '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="dvSave">保存</button>');
    $('#dvSave').onclick = async () => {
      const payload = {
        name: $('#dvName').value.trim(), placeId: $('#dvPlace').value, type: $('#dvType').value,
        status: $('#dvStatus').value, battery: Number($('#dvBattery').value),
        model: $('#dvModel').value.trim(), serialNo: $('#dvSerial').value.trim(), refId: $('#dvRef').value.trim()
      };
      if (!payload.name || !payload.placeId) { toast('请填写设备名称并选择辖区'); return; }
      try {
        if (isNew) {
          const d = await api('/admin/devices', { method: 'POST', body: payload });
          toast('设备已接入，绑定码 ' + d.device.bindCode);
          closeModal();
          renderDevices();
          deviceDetail(d.device.id);
        } else {
          await api('/admin/devices/' + encodeURIComponent(x.id), { method: 'PUT', body: payload });
          toast('已保存'); closeModal(); renderDevices();
        }
      } catch (e) { toast(e.message); }
    };
  }

  async function deviceDetail(deviceId) {
    const d = await api('/admin/devices/' + encodeURIComponent(deviceId));
    const dv = d.device;
    const tel = d.telemetry && d.telemetry.length ? d.telemetry.slice(0, 10).map((t) =>
      '<tr><td>' + fmt(t.at) + '</td><td>' + (t.hr == null ? '—' : t.hr + ' bpm') + '</td><td>' + (t.spo2 == null ? '—' : t.spo2 + '%') + '</td><td>' + (t.battery == null ? '—' : t.battery + '%') + '</td><td class="sub">' + esc(t.lat && t.lng ? t.lat + ', ' + t.lng : '—') + '</td></tr>'
    ).join('') : '<tr><td colspan="5" class="empty">暂无遥测数据</td></tr>';
    const evs = d.events && d.events.length ? d.events.slice(0, 12).map((e) =>
      '<div class="alarm ' + esc(e.level) + '"><i></i><div><b>' + esc(e.message) + '</b><span>' + fmt(e.createdAt) + ' · ' + esc(e.type) + '</span></div></div>'
    ).join('') : '<div class="empty">暂无告警事件</div>';
    const linked = d.linked ? '<div class="kv"><span>关联资源</span><b>' + esc(d.linked.name) + ' · ' + esc(d.linked.status) + '</b></div>' : '';
    const secret = has('device.manage') ?
      '<div class="divider"></div><div class="note" style="margin-bottom:6px">接入凭证（仅展示给有管理权限的人员）</div>' +
      '<div class="kv"><span>绑定码</span><b id="dvBind">' + esc(dv.bindCode || '未生成 / 已绑定') + '</b></div>' +
      '<div class="kv"><span>接入令牌</span><b style="max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" id="dvToken">' + esc(dv.ingestToken || '—') + '</b></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="act" id="dvCopyBind">复制绑定码</button><button class="act" id="dvCopyToken">复制令牌</button>' +
      '<button class="act" id="dvRotate">轮换令牌</button><button class="act" id="dvRebind">重置绑定码</button>' +
      '<button class="act danger" id="dvUnbind">解绑用户</button></div>' : '';
    openModal('设备详情 · ' + dv.name,
      '<div class="grid3" style="margin-bottom:12px">' +
        '<div class="kpi ' + (dv.status === 'alarm' ? 'danger' : dv.status === 'offline' ? 'warn' : 'ok') + '"><span>状态</span><b style="font-size:19px">' + esc(dv.statusLabel) + '</b></div>' +
        '<div class="kpi"><span>电量</span><b style="font-size:19px">' + (dv.battery == null ? '—' : dv.battery + '%') + '</b></div>' +
        '<div class="kpi"><span>最后在线</span><b style="font-size:15px;margin-top:10px">' + esc(fmt(dv.lastSeenAt)) + '</b></div>' +
      '</div>' +
      '<div class="kv"><span>设备编号</span><b>' + esc(dv.id) + '</b></div>' +
      '<div class="kv"><span>类型 / 型号</span><b>' + esc(deviceTypeLabel(dv.type)) + ' · ' + esc(dv.model || '—') + '</b></div>' +
      '<div class="kv"><span>序列号</span><b>' + esc(dv.serialNo || '—') + '</b></div>' +
      '<div class="kv"><span>所属辖区</span><b>' + esc(dv.place || '—') + '</b></div>' +
      '<div class="kv"><span>绑定用户</span><b>' + esc(dv.ownerName || '未绑定') + '</b></div>' +
      linked + secret +
      '<div class="divider"></div><div class="note" style="margin-bottom:6px">最近遥测</div>' +
      '<table><thead><tr><th>时间</th><th>心率</th><th>血氧</th><th>电量</th><th>坐标</th></tr></thead><tbody>' + tel + '</tbody></table>' +
      '<div class="divider"></div><div class="note" style="margin-bottom:2px">告警与事件</div>' + evs,
      '<button class="ghost" data-act="modal-close">关闭</button>', true);
    const copy = async (text, tip) => {
      try { await navigator.clipboard.writeText(text); toast(tip); } catch (e) { toast('复制失败，请手动选择文本'); }
    };
    if ($('#dvCopyBind')) $('#dvCopyBind').onclick = () => copy(dv.bindCode || '', '绑定码已复制');
    if ($('#dvCopyToken')) $('#dvCopyToken').onclick = () => copy(dv.ingestToken || '', '接入令牌已复制');
    if ($('#dvRotate')) $('#dvRotate').onclick = async () => {
      try {
        await api('/admin/devices/' + encodeURIComponent(dv.id) + '/rotate-token', { method: 'POST' });
        toast('令牌已轮换，请更新设备配置');
        closeModal();
        deviceDetail(dv.id);
      } catch (e) { toast(e.message); }
    };
    if ($('#dvRebind')) $('#dvRebind').onclick = async () => {
      try {
        const r = await api('/admin/devices/' + encodeURIComponent(dv.id) + '/bind-code', { method: 'POST' });
        toast('新绑定码：' + r.bindCode);
        closeModal();
        deviceDetail(dv.id);
      } catch (e) { toast(e.message); }
    };
    if ($('#dvUnbind')) $('#dvUnbind').onclick = () => {
      confirmModal('解绑用户', '解绑后设备将不再向该用户展示，确定继续？', '解绑', async () => {
        await api('/admin/devices/' + encodeURIComponent(dv.id) + '/unbind', { method: 'POST' });
        toast('已解绑'); renderDevices();
      }, true);
    };
  }

  /* ---------------- 培训管理 ---------------- */
  function dtLocal(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  async function renderTraining() {
    await getPlaces();
    const d = await api('/admin/training/sessions');
    const rows = d.items.length ? d.items.map((s) => {
      const ops = ['<button class="act" data-act="training-enrollments" data-id="' + esc(s.id) + '">名单</button>'];
      if (has('training.manage')) {
        ops.push('<button class="act" data-act="training-edit" data-id="' + esc(s.id) + '">编辑</button>');
        ops.push('<button class="act danger" data-act="training-delete" data-id="' + esc(s.id) + '">删除</button>');
      }
      return '<tr><td><b>' + esc(s.title) + '</b><span class="sub">' + esc(s.category || '') + ' · ' + esc(s.teacher || '') + '</span></td>' +
        '<td>' + esc(s.place) + '</td>' +
        '<td class="sub">' + esc(fmt(s.startsAt)) + '<br/>截止 ' + esc(fmt(s.signupDeadline)) + '</td>' +
        '<td>' + s.enrolled + ' / ' + s.quota + '<span class="sub">结业 ' + s.completed + '</span></td>' +
        '<td>' + pill(s.status) + '</td><td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="empty">暂无培训期次</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar"><span class="subtle">共 ' + d.items.length + ' 个期次</span>' +
      '<div class="spacer"></div>' +
      (has('training.manage') ? '<button class="primary" data-act="training-add">新增培训</button>' : '') +
      '</div><table><thead><tr><th>培训</th><th>辖区</th><th>时间</th><th>报名 / 名额</th><th>状态</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function trainingModal(s) {
    const isNew = !s;
    const item = s || { title: '', placeId: '', category: '基础急救', description: '', teacher: '', location: '', startsAt: '', endsAt: '', signupDeadline: '', quota: 30, status: 'open' };
    openModal(isNew ? '新增培训期次' : '编辑培训期次',
      '<div class="form-grid">' +
      field('培训名称', '<input id="tTitle" value="' + esc(item.title) + '" />') +
      field('所属辖区', '<select id="tPlace"><option value="">全平台</option>' + placeOptions(item.placeId, false) + '</select>') +
      field('类别', '<input id="tCategory" value="' + esc(item.category || '') + '" />') +
      field('讲师', '<input id="tTeacher" value="' + esc(item.teacher || '') + '" />') +
      field('开始时间', '<input id="tStart" type="datetime-local" value="' + esc(dtLocal(item.startsAt)) + '" />') +
      field('结束时间', '<input id="tEnd" type="datetime-local" value="' + esc(dtLocal(item.endsAt)) + '" />') +
      field('报名截止', '<input id="tDeadline" type="datetime-local" value="' + esc(dtLocal(item.signupDeadline)) + '" />') +
      field('名额', '<input id="tQuota" type="number" min="1" value="' + esc(item.quota) + '" />') +
      field('地点', '<input id="tLocation" value="' + esc(item.location || '') + '" />') +
      field('状态', '<select id="tStatus">' + options([{ value: 'open', label: '报名中' }, { value: 'closed', label: '已截止' }, { value: 'finished', label: '已结束' }], item.status) + '</select>') +
      '<div class="full">' + field('培训简介', '<textarea id="tDesc" style="min-height:80px">' + esc(item.description || '') + '</textarea>') + '</div>' +
      '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="tSave">保存</button>');
    $('#tSave').onclick = async () => {
      const payload = {
        title: $('#tTitle').value.trim(), placeId: $('#tPlace').value || null,
        category: $('#tCategory').value.trim(), teacher: $('#tTeacher').value.trim(),
        location: $('#tLocation').value.trim(), description: $('#tDesc').value.trim(),
        startsAt: $('#tStart').value || null, endsAt: $('#tEnd').value || null,
        signupDeadline: $('#tDeadline').value || null, quota: Number($('#tQuota').value) || 30,
        status: $('#tStatus').value
      };
      if (!payload.title) { toast('请填写培训名称'); return; }
      try {
        if (isNew) await api('/admin/training/sessions', { method: 'POST', body: payload });
        else await api('/admin/training/sessions/' + encodeURIComponent(s.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); renderTraining();
      } catch (e) { toast(e.message); }
    };
  }

  async function trainingEnrollments(s) {
    const d = await api('/admin/training/sessions/' + encodeURIComponent(s.id) + '/enrollments');
    const rows = d.items.length ? d.items.map((e) => {
      const ops = has('training.manage') && e.status !== 'completed'
        ? '<button class="act" data-act="training-complete" data-id="' + esc(e.id) + '">标记结业</button>' : '—';
      return '<tr><td><b>' + esc(e.name) + '</b><span class="sub">' + esc(e.phone || e.email || '') + '</span></td>' +
        '<td>' + pill(e.status) + '</td><td>' + fmt(e.enrolledAt, true) + '</td><td>' + ops + '</td></tr>';
    }).join('') : '<tr><td colspan="4" class="empty">暂无报名</td></tr>';
    openModal('报名名单 · ' + s.title,
      '<table><thead><tr><th>学员</th><th>状态</th><th>报名时间</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table>',
      '<button class="ghost" data-act="modal-close">关闭</button>', true);
  }

  /* ---------------- 内容运营：公告 / 题库 / 成绩 ---------------- */
  async function renderContent() {
    await getPlaces();
    const [ann, quiz, attempts] = await Promise.all([
      has('announcement.manage') ? api('/admin/announcements') : Promise.resolve({ items: [] }),
      has('quiz.view') ? api('/admin/quiz/questions') : Promise.resolve({ items: [] }),
      has('quiz.view') ? api('/admin/quiz/attempts') : Promise.resolve({ items: [] })
    ]);
    const annRows = ann.items.length ? ann.items.map((a) =>
      '<tr><td><b>' + esc(a.title) + '</b><span class="sub">' + esc(a.place) + (a.pinned ? ' · 置顶' : '') + '</span></td>' +
      '<td>' + pill(a.level) + '</td><td>' + fmt(a.createdAt, true) + '</td>' +
      '<td><button class="act" data-act="ann-edit" data-id="' + esc(a.id) + '">编辑</button><button class="act danger" data-act="ann-delete" data-id="' + esc(a.id) + '">删除</button></td></tr>'
    ).join('') : '<tr><td colspan="4" class="empty">暂无公告</td></tr>';
    const quizRows = quiz.items.length ? quiz.items.map((q) =>
      '<tr><td><b>' + esc(q.question) + '</b><span class="sub">' + esc(q.category || '') + '</span></td>' +
      '<td class="sub">' + esc((q.options || []).join(' / ')) + '</td>' +
      '<td>' + String.fromCharCode(65 + q.answerIndex) + '</td>' +
      '<td><button class="act" data-act="quiz-edit" data-id="' + esc(q.id) + '">编辑</button><button class="act danger" data-act="quiz-delete" data-id="' + esc(q.id) + '">删除</button></td></tr>'
    ).join('') : '<tr><td colspan="4" class="empty">暂无题目</td></tr>';
    const attRows = attempts.items.length ? attempts.items.slice(0, 20).map((a) =>
      '<tr><td>' + esc(a.name) + '<span class="sub">' + esc(a.phone || '') + '</span></td>' +
      '<td>' + a.score + ' / ' + a.total + '</td><td>' + pill(a.passed ? 'approved' : 'rejected') + '</td><td>' + fmt(a.createdAt, true) + '</td></tr>'
    ).join('') : '<tr><td colspan="4" class="empty">暂无考核记录</td></tr>';
    view().innerHTML =
      '<div class="card"><div class="card-head"><h2>首页公告</h2>' +
        (has('announcement.manage') ? '<button class="primary" data-act="ann-add">发布公告</button>' : '') +
      '</div><table><thead><tr><th>公告</th><th>级别</th><th>发布时间</th><th>操作</th></tr></thead><tbody>' + annRows + '</tbody></table></div>' +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h2>急救题库</h2>' +
        (has('quiz.manage') ? '<button class="primary" data-act="quiz-add">新增题目</button>' : '') +
      '</div><table><thead><tr><th>题目</th><th>选项</th><th>答案</th><th>操作</th></tr></thead><tbody>' + quizRows + '</tbody></table></div>' +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h2>最近考核成绩</h2><span>最多显示 20 条</span></div>' +
        '<table><thead><tr><th>用户</th><th>得分</th><th>结果</th><th>时间</th></tr></thead><tbody>' + attRows + '</tbody></table></div>';
  }

  function announcementModal(a) {
    const isNew = !a;
    const item = a || { title: '', body: '', level: 'info', pinned: false, placeId: '', expiresAt: '' };
    openModal(isNew ? '发布公告' : '编辑公告',
      '<div class="form-grid">' +
      field('标题', '<input id="anTitle" value="' + esc(item.title) + '" />') +
      field('级别', '<select id="anLevel">' + options([{ value: 'info', label: '通知' }, { value: 'success', label: '完成' }, { value: 'warning', label: '预警' }, { value: 'critical', label: '紧急' }], item.level) + '</select>') +
      field('辖区', '<select id="anPlace"><option value="">全平台</option>' + placeOptions(item.placeId, false) + '</select>') +
      field('过期时间', '<input id="anExpire" type="date" value="' + esc((item.expiresAt || '').slice(0, 10)) + '" />') +
      '<div class="full checks"><label><input type="checkbox" id="anPinned"' + (item.pinned ? ' checked' : '') + '/> 置顶显示</label></div>' +
      '<div class="full">' + field('正文', '<textarea id="anBody" style="min-height:100px">' + esc(item.body || '') + '</textarea>') + '</div>' +
      '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="anSave">保存</button>');
    $('#anSave').onclick = async () => {
      const payload = {
        title: $('#anTitle').value.trim(), body: $('#anBody').value.trim(), level: $('#anLevel').value,
        placeId: $('#anPlace').value || null, pinned: $('#anPinned').checked,
        expiresAt: $('#anExpire').value ? $('#anExpire').value + 'T23:59:59+08:00' : null
      };
      if (!payload.title) { toast('请填写公告标题'); return; }
      try {
        if (isNew) await api('/admin/announcements', { method: 'POST', body: payload });
        else await api('/admin/announcements/' + encodeURIComponent(a.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); renderContent();
      } catch (e) { toast(e.message); }
    };
  }

  function quizModal(q) {
    const isNew = !q;
    const item = q || { category: '基础急救', question: '', options: ['', '', '', ''], answerIndex: 0, explanation: '' };
    const opts = item.options.slice(0, 4);
    while (opts.length < 4) opts.push('');
    const optFields = opts.map((o, i) => field('选项 ' + String.fromCharCode(65 + i), '<input class="qOpt" data-i="' + i + '" value="' + esc(o) + '" />')).join('');
    openModal(isNew ? '新增题目' : '编辑题目',
      '<div class="form-grid">' +
      field('类别', '<input id="qCategory" value="' + esc(item.category || '') + '" />') +
      field('正确答案', '<select id="qAnswer">' + options([0, 1, 2, 3].map((i) => ({ value: i, label: String.fromCharCode(65 + i) })), item.answerIndex) + '</select>') +
      '<div class="full">' + field('题干', '<input id="qQuestion" value="' + esc(item.question) + '" />') + '</div>' +
      '<div class="full"><div class="form-grid">' + optFields + '</div></div>' +
      '<div class="full">' + field('解析', '<textarea id="qExplain" style="min-height:70px">' + esc(item.explanation || '') + '</textarea>') + '</div>' +
      '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="qSave">保存</button>');
    $('#qSave').onclick = async () => {
      const optionsArr = Array.from(document.querySelectorAll('.qOpt')).map((x) => x.value.trim()).filter(Boolean);
      const payload = {
        category: $('#qCategory').value.trim() || '基础急救', question: $('#qQuestion').value.trim(),
        options: optionsArr, answerIndex: Number($('#qAnswer').value),
        explanation: $('#qExplain').value.trim()
      };
      if (!payload.question || optionsArr.length < 2) { toast('请填写题干与至少两个选项'); return; }
      if (payload.answerIndex >= optionsArr.length) { toast('正确答案超出选项范围'); return; }
      try {
        if (isNew) await api('/admin/quiz/questions', { method: 'POST', body: payload });
        else await api('/admin/quiz/questions/' + encodeURIComponent(q.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); renderContent();
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------------- 救护员认证审核 ---------------- */
  async function renderRescuers() {
    const d = await api('/admin/rescuer-applications');
    const rows = d.items.length ? d.items.map((a) => {
      const ops = ['<button class="act" data-act="rs-view" data-id="' + esc(a.id) + '">查看</button>'];
      if (a.status === 'pending' && has('volunteer.verify')) {
        ops.push('<button class="act" data-act="rs-review" data-id="' + esc(a.id) + '">审核</button>');
      }
      return '<tr><td><b>' + esc(a.realName) + '</b><span class="sub">' + esc(a.phone || '') + '</span></td>' +
        '<td>' + esc(a.certType || '') + '<span class="sub">' + esc(a.certNo || '') + '</span></td>' +
        '<td>' + esc(a.place) + '</td><td>' + pill(a.status === 'approved' ? 'certified' : a.status === 'rejected' ? 'rejected' : 'review_pending') + '</td>' +
        '<td>' + fmt(a.createdAt, true) + '</td><td>' + ops.join('') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="empty">暂无认证申请</td></tr>';
    view().innerHTML = '<div class="card"><div class="card-head"><h2>救护员认证申请</h2><span>共 ' + d.items.length + ' 条</span></div>' +
      '<table><thead><tr><th>申请人</th><th>证件</th><th>辖区</th><th>状态</th><th>提交时间</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  async function rescuerReviewModal(a) {
    const img = a.hasImage ? '<img src="' + esc(a.certImage) + '" alt="证件照片" style="max-width:100%;border-radius:8px;margin-top:8px" />' : '<div class="sub">未上传证件照片</div>';
    openModal('审核认证 · ' + a.realName,
      '<div class="form-grid">' +
      field('申请人', '<b>' + esc(a.realName) + '</b>') +
      field('联系电话', esc(a.phone || '—')) +
      field('辖区', esc(a.place)) +
      field('证件类型', esc(a.certType || '—')) +
      field('证件编号', esc(a.certNo || '—')) +
      field('发证机构', esc(a.certIssuer || '—')) +
      '<div class="full">' + img + '</div>' +
      '<div class="full">' + field('审核意见', '<textarea id="rsNote" style="min-height:70px" placeholder="通过可不填；驳回请填写原因"></textarea>') + '</div>' +
      '</div>',
      '<button class="ghost" data-act="modal-close">取消</button>' +
      '<button class="danger-btn" id="rsReject">驳回</button>' +
      '<button class="primary" id="rsApprove">通过认证</button>');
    const submit = async (decision) => {
      try {
        await api('/admin/rescuer-applications/' + encodeURIComponent(a.id) + '/review', {
          method: 'POST', body: { decision, note: $('#rsNote').value.trim() }
        });
        toast(decision === 'approved' ? '已通过认证' : '已驳回申请');
        closeModal(); renderRescuers();
      } catch (e) { toast(e.message); }
    };
    $('#rsApprove').onclick = () => submit('approved');
    $('#rsReject').onclick = () => submit('rejected');
  }

  async function openRescuerImage(el) {
    const a = await api('/admin/rescuer-applications/' + encodeURIComponent(el.dataset.id));
    openModal('认证申请 · ' + a.realName,
      '<div class="form-grid">' +
      field('申请人', '<b>' + esc(a.realName) + '</b>') +
      field('联系电话', esc(a.phone || '—')) +
      field('辖区', esc(a.place)) +
      field('证件类型', esc(a.certType || '—')) +
      field('证件编号', esc(a.certNo || '—')) +
      field('状态', pill(a.status === 'approved' ? 'certified' : a.status === 'rejected' ? 'rejected' : 'review_pending')) +
      '<div class="full">' + (a.hasImage ? '<img src="' + esc(a.certImage) + '" style="max-width:100%;border-radius:8px" />' : '<div class="sub">未上传证件照片</div>') + '</div>' +
      (a.reviewNote ? '<div class="full">' + field('审核意见', esc(a.reviewNote)) + '</div>' : '') +
      '</div>',
      '<button class="ghost" data-act="modal-close">关闭</button>', true);
  }

  /* ---------------- 组织架构 ---------------- */
  async function renderPlaces() {
    const d = await api('/admin/places');
    state.places = d.items;
    const rows = d.items.map((p) => {
      const ops = [];
      if (has('place.manage')) {
        ops.push('<button class="act" data-act="place-add-child" data-id="' + esc(p.id) + '">新增下级</button>');
        ops.push('<button class="act" data-act="place-edit" data-id="' + esc(p.id) + '">编辑</button>');
        ops.push('<button class="act danger" data-act="place-delete" data-id="' + esc(p.id) + '">删除</button>');
      }
      const pad = '　'.repeat(Math.max(0, p.level - 1));
      return '<tr><td><b>' + pad + esc(p.name) + '</b><span class="sub">' + esc(p.id) + '</span></td>' +
        '<td>' + esc(p.type) + '</td><td>L' + p.level + '</td>' +
        '<td>' + p.counts.users + ' / ' + p.counts.volunteers + ' / ' + p.counts.vehicles + ' / ' + p.counts.aeds + '</td>' +
        '<td class="sub">' + (p.center.lat ? p.center.lat.toFixed(4) + ', ' + p.center.lng.toFixed(4) : '—') + '</td>' +
        '<td>' + (ops.join('') || '<span class="subtle">只读</span>') + '</td></tr>';
    }).join('');
    view().innerHTML = '<div class="card"><div class="toolbar"><span class="subtle">用户 / 志愿者 / 车辆 / AED 数量</span><div class="spacer"></div>' +
      (has('place.manage') ? '<button class="primary" data-act="place-add">新增辖区</button>' : '') +
      '</div><table><thead><tr><th>辖区</th><th>类型</th><th>层级</th><th>用户 / 志愿者 / 车辆 / AED</th><th>中心坐标</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function placeModal(p, parentId) {
    const isNew = !p;
    const item = p || { name: '', type: 'community', center: { lat: '', lng: '' } };
    openModal(isNew ? '新增辖区' : '编辑辖区',
      '<div class="form-grid">' + field('辖区名称', '<input id="pName" value="' + esc(item.name) + '" />') +
      field('类型', '<select id="pType">' + options([{ value: 'province', label: '省' }, { value: 'city', label: '市' }, { value: 'district', label: '区/县' }, { value: 'community', label: '社区' }, { value: 'village', label: '村' }, { value: 'campus', label: '校园' }, { value: 'org', label: '机构' }], item.type) + '</select>') +
      (isNew ? '<div class="full">' + field('上级辖区', '<select id="pParent"><option value="">（顶级）</option>' + placeOptions(parentId || '', false) + '</select>') + '</div>' : '') +
      field('中心纬度', '<input id="pLat" type="number" step="0.000001" value="' + esc(item.center.lat || '') + '" />') +
      field('中心经度', '<input id="pLng" type="number" step="0.000001" value="' + esc(item.center.lng || '') + '" />') + '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="pSave">保存</button>');
    $('#pSave').onclick = async () => {
      const payload = {
        name: $('#pName').value.trim(), type: $('#pType').value,
        centerLat: $('#pLat').value === '' ? null : Number($('#pLat').value),
        centerLng: $('#pLng').value === '' ? null : Number($('#pLng').value)
      };
      if (isNew) payload.parentId = $('#pParent').value || null;
      if (!payload.name) { toast('请填写辖区名称'); return; }
      try {
        if (isNew) await api('/admin/places', { method: 'POST', body: payload });
        else await api('/admin/places/' + encodeURIComponent(p.id), { method: 'PUT', body: payload });
        toast('已保存'); closeModal(); state.places = null; renderPlaces();
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------------- 用户 ---------------- */
  async function renderUsers() {
    await Promise.all([getPlaces(), getRoles()]);
    const f = state.filters.users;
    const qs = new URLSearchParams();
    if (f.q) qs.set('q', f.q);
    if (f.role) qs.set('role', f.role);
    qs.set('page', f.page);
    qs.set('pageSize', 20);
    const [d, roles] = await Promise.all([api('/admin/users?' + qs.toString()), getRoles()]);
    const rows = d.items.length ? d.items.map((u) =>
      '<tr><td><b>' + esc(u.name) + '</b><span class="sub">' + esc(u.phone || u.email || '') + '</span></td>' +
      '<td>' + (u.roles.length ? u.roles.map((r) => '<span class="tag">' + esc(roleName(r.role)) + (r.placeId ? ' · ' + esc(placeName(r.placeId)) : '') + '</span>').join('') : '<span class="subtle">无角色</span>') + '</td>' +
      '<td>' + (u.disabled ? '<span class="pill bad">已禁用</span>' : '<span class="pill ok">正常</span>') + '</td>' +
      '<td>' + fmt(u.createdAt) + '</td>' +
      '<td>' + (has('user.manage') ? '<button class="act" data-act="user-roles" data-id="' + esc(u.id) + '">角色</button>' +
        '<button class="act" data-act="user-password" data-id="' + esc(u.id) + '">重置密码</button>' +
        '<button class="act ' + (u.disabled ? '' : 'danger') + '" data-act="user-toggle" data-id="' + esc(u.id) + '" data-disabled="' + (u.disabled ? '0' : '1') + '">' + (u.disabled ? '启用' : '禁用') + '</button>' : '') + '</td></tr>'
    ).join('') : '<tr><td colspan="5" class="empty">没有符合条件的用户</td></tr>';
    const totalPages = Math.max(1, Math.ceil(d.total / d.pageSize));
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<input class="grow" data-filter="user-q" placeholder="搜索姓名 / 手机号 / 邮箱" value="' + esc(f.q) + '" />' +
      '<select data-filter="user-role"><option value="">全部角色</option>' + roles.map((r) => '<option value="' + esc(r.code) + '"' + (r.code === f.role ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select>' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.total + ' 人</span>' +
      (has('user.manage') ? '<button class="primary" data-act="user-add">新增用户</button>' : '') +
      '</div><table><thead><tr><th>用户</th><th>角色 / 辖区</th><th>状态</th><th>创建时间</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pager"><span>第 ' + d.page + '/' + totalPages + ' 页</span><div class="btns">' +
      '<button class="act" data-act="page" data-dir="-1" ' + (f.page <= 1 ? 'disabled' : '') + '>上一页</button>' +
      '<button class="act" data-act="page" data-dir="1" ' + (f.page >= totalPages ? 'disabled' : '') + '>下一页</button></div></div></div>';
  }

  let rolesCache = null;
  async function getRoles(force) {
    if (!rolesCache || force) rolesCache = (await api('/admin/roles')).items;
    return rolesCache;
  }

  function userModal() {
    const roles = rolesCache || [];
    openModal('新增用户',
      '<div class="form-grid">' + field('姓名', '<input id="uName" />') +
      field('手机号', '<input id="uPhone" />') +
      field('邮箱', '<input id="uEmail" />') +
      field('初始密码', '<input id="uPassword" type="password" placeholder="至少 8 位" />') +
      '<div class="full">' + field('所属辖区', '<select id="uPlace">' + placeOptions('', false) + '</select>') + '</div>' +
      '<div class="full"><label class="subtle">分配角色</label><div class="checks" style="margin-top:6px">' +
      roles.map((r) => '<label><input type="checkbox" class="uRole" value="' + esc(r.code) + '"' + (r.code === 'citizen' ? ' checked' : '') + '/> ' + esc(r.name) + '</label>').join('') +
      '</div></div></div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="uSave">创建</button>');
    $('#uSave').onclick = async () => {
      const roleCodes = Array.from(document.querySelectorAll('.uRole:checked')).map((x) => x.value);
      const placeId = $('#uPlace').value;
      if (!roleCodes.length) { toast('请至少选择一个角色'); return; }
      try {
        await api('/admin/users', {
          method: 'POST', body: {
            name: $('#uName').value.trim(), phone: $('#uPhone').value.trim(), email: $('#uEmail').value.trim(),
            password: $('#uPassword').value, placeId, roles: roleCodes.map((role) => ({ role, placeId }))
          }
        });
        toast('用户已创建'); closeModal(); renderUsers();
      } catch (e) { toast(e.message); }
    };
  }

  async function userRolesModal(u) {
    const roles = await getRoles(true);
    openModal('分配角色 · ' + u.name,
      '<div class="field"><label>所属辖区（应用于所选角色）</label><select id="urPlace">' + placeOptions(u.roles[0] && u.roles[0].placeId, false) + '</select></div>' +
      '<div class="checks" style="margin-top:10px">' + roles.map((r) =>
        '<label><input type="checkbox" class="urRole" value="' + esc(r.code) + '"' + (u.roles.some((x) => x.role === r.code) ? ' checked' : '') + '/> ' + esc(r.name) + '</label>').join('') + '</div>' +
      '<div class="note" style="margin-top:10px">当前角色：' + esc(u.roles.map((r) => roleName(r.role) + ' · ' + placeName(r.placeId)).join('；') || '无') + '</div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="urSave">保存角色</button>');
    $('#urSave').onclick = async () => {
      const codes = Array.from(document.querySelectorAll('.urRole:checked')).map((x) => x.value);
      if (!codes.length) { toast('至少保留一个角色'); return; }
      const placeId = $('#urPlace').value;
      try {
        await api('/admin/users/' + encodeURIComponent(u.id) + '/roles', { method: 'PUT', body: { roles: codes.map((role) => ({ role, placeId })) } });
        toast('角色已更新'); closeModal(); renderUsers();
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------------- 角色与权限 ---------------- */
  async function renderRoles() {
    const [roles, perm] = await Promise.all([getRoles(true), api('/admin/permissions')]);
    const modules = perm.modules;
    const permName = {};
    modules.forEach((m) => m.permissions.forEach((p) => { permName[p.code] = p.name; }));
    const cards = roles.map((r) =>
      '<tr><td><b>' + esc(r.name) + '</b><span class="sub">' + esc(r.code) + '</span></td>' +
      '<td>' + (r.isSystem ? '<span class="pill info">系统角色</span>' : '<span class="pill ok">自定义</span>') + '</td>' +
      '<td class="sub">' + esc(r.description || '') + '</td><td>' + r.users + ' 人</td><td>' + r.permissions.length + ' 项</td>' +
      '<td><button class="act" data-act="role-view" data-code="' + esc(r.code) + '">权限</button>' +
      (has('role.manage') && !r.isSystem ? '<button class="act" data-act="role-edit" data-code="' + esc(r.code) + '">编辑</button><button class="act danger" data-act="role-delete" data-code="' + esc(r.code) + '">删除</button>' : '') +
      '</td></tr>'
    ).join('');
    view().innerHTML = '<div class="card"><div class="toolbar"><span class="subtle">共 ' + roles.length + ' 个角色 · 权限点 ' + Object.keys(permName).length + ' 个</span><div class="spacer"></div>' +
      (has('role.manage') ? '<button class="primary" data-act="role-add">新建自定义角色</button>' : '') +
      '</div><table><thead><tr><th>角色</th><th>类型</th><th>说明</th><th>用户数</th><th>权限数</th><th>操作</th></tr></thead><tbody>' + cards + '</tbody></table></div>' +
      '<div class="card"><div class="card-head"><h2>权限点目录</h2><span>服务端逐接口校验</span></div><div class="card-body" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">' +
      modules.map((m) => '<div class="perm-group"><h4>' + esc(m.name) + '</h4>' + m.permissions.map((p) => '<div class="subtle" style="padding:2px 0">' + esc(p.name) + ' <span style="color:#57647A">' + esc(p.code) + '</span></div>').join('') + '</div>').join('') +
      '</div></div>';
  }

  function roleModal(role) {
    const isNew = !role;
    const all = state.permissionModules || [];
    const body = '<div class="form-grid">' + field('角色名称', '<input id="rName" value="' + esc(role ? role.name : '') + '" />') +
      field('角色标识', '<input id="rCode" value="' + esc(role ? role.code : '') + '" ' + (isNew ? 'placeholder="留空自动生成"' : 'disabled') + ' />') +
      '<div class="full">' + field('说明', '<input id="rDesc" value="' + esc(role ? role.description || '' : '') + '" />') + '</div></div>' +
      '<div class="divider"></div>' + all.map((m) =>
        '<div class="perm-group"><h4>' + esc(m.name) + '</h4><div class="checks">' + m.permissions.map((p) =>
          '<label><input type="checkbox" class="rp" value="' + esc(p.code) + '"' + (role && role.permissions.includes(p.code) ? ' checked' : '') + '/> ' + esc(p.name) + '</label>').join('') + '</div></div>'
      ).join('');
    openModal(isNew ? '新建自定义角色' : '编辑角色 · ' + role.name, body,
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="rSave">保存</button>', true);
    $('#rSave').onclick = async () => {
      const permissions = Array.from(document.querySelectorAll('.rp:checked')).map((x) => x.value);
      const payload = { name: $('#rName').value.trim(), description: $('#rDesc').value.trim(), permissions };
      if (isNew) payload.code = $('#rCode').value.trim();
      if (!payload.name) { toast('请填写角色名称'); return; }
      try {
        if (isNew) await api('/admin/roles', { method: 'POST', body: payload });
        else await api('/admin/roles/' + encodeURIComponent(role.code), { method: 'PUT', body: payload });
        toast('角色已保存'); closeModal(); rolesCache = null; renderRoles();
      } catch (e) { toast(e.message); }
    };
  }

  async function roleView(code) {
    const roles = await getRoles(true);
    const role = roles.find((r) => r.code === code);
    if (!role) return;
    const perm = await api('/admin/permissions');
    const set = new Set(role.permissions);
    const body = perm.modules.map((m) =>
      '<div class="perm-group"><h4>' + esc(m.name) + '</h4>' + m.permissions.map((p) =>
        '<div class="subtle" style="padding:3px 0;color:' + (set.has(p.code) ? '#E9EEF6' : '#57647A') + '">' + (set.has(p.code) ? '✓ ' : '— ') + esc(p.name) + '</div>').join('') + '</div>'
    ).join('');
    openModal('角色权限 · ' + role.name, body, '<button class="ghost" data-act="modal-close">关闭</button>', true);
  }

  /* ---------------- 通知中心 ---------------- */
  async function renderNotifications() {
    const f = state.filters.notifications;
    const d = await api('/admin/notifications?pageSize=100' + (f.level ? '&level=' + encodeURIComponent(f.level) : ''));
    const rows = d.items.length ? d.items.map((n) =>
      '<tr><td>' + pill(n.level) + '</td><td><b>' + (n.read ? '' : '<span style="color:#FF7B6C">● </span>') + esc(n.title) + '</b><span class="sub">' + esc(n.body || '') + '</span></td>' +
      '<td class="sub">' + esc(n.type) + '</td><td>' + fmt(n.createdAt, true) + '</td>' +
      '<td>' + (n.read ? '<span class="subtle">已读</span>' : '<button class="act" data-act="notif-read" data-id="' + esc(n.id) + '">标记已读</button>') + '</td></tr>'
    ).join('') : '<tr><td colspan="5" class="empty">暂无通知</td></tr>';
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<select data-filter="notif-level">' + options([{ value: '', label: '全部级别' }, { value: 'critical', label: '紧急' }, { value: 'warning', label: '预警' }, { value: 'success', label: '完成' }, { value: 'info', label: '通知' }], f.level) + '</select>' +
      '<div class="spacer"></div><span class="subtle">未读 ' + d.unread + ' 条</span>' +
      '<button class="ghost" data-act="notif-readall">全部已读</button>' +
      (has('notification.send') ? '<button class="primary" data-act="notif-send">发送通知</button>' : '') +
      '</div><table><thead><tr><th>级别</th><th>内容</th><th>类型</th><th>时间</th><th>状态</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    setUnread(d.unread);
  }

  function notifyModal() {
    openModal('发送通知',
      '<div class="form-grid">' + field('标题', '<input id="nTitle" />') +
      field('级别', '<select id="nLevel">' + options([{ value: 'info', label: '通知' }, { value: 'warning', label: '预警' }, { value: 'critical', label: '紧急' }], 'info') + '</select>') +
      '<div class="full">' + field('内容', '<textarea id="nBody"></textarea>') + '</div>' +
      '<div class="full">' + field('目标辖区（可选）', '<select id="nPlace"><option value="">全部可见辖区</option>' + placeOptions('', false) + '</select>') + '</div>' +
      '<div class="full"><label class="subtle">目标角色（不选则发送给所选辖区全部管理账号）</label><div class="checks" style="margin-top:6px">' +
      (rolesCache || []).filter((r) => !['citizen', 'volunteer'].includes(r.code)).map((r) => '<label><input type="checkbox" class="nRole" value="' + esc(r.code) + '"/> ' + esc(r.name) + '</label>').join('') +
      '</div></div></div>',
      '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="nSave">发送</button>');
    $('#nSave').onclick = async () => {
      const roles = Array.from(document.querySelectorAll('.nRole:checked')).map((x) => x.value);
      try {
        const d = await api('/admin/notifications', {
          method: 'POST', body: {
            title: $('#nTitle').value.trim(), body: $('#nBody').value.trim(), level: $('#nLevel').value,
            placeId: $('#nPlace').value || null, roles
          }
        });
        toast('已发送给 ' + d.sent + ' 人'); closeModal(); renderNotifications();
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------------- 审计 ---------------- */
  async function renderAudit() {
    await getPlaces();
    const f = state.filters.audit;
    const qs = new URLSearchParams();
    if (f.q) qs.set('q', f.q);
    if (f.entity) qs.set('entity', f.entity);
    if (f.from) qs.set('from', f.from);
    if (f.to) qs.set('to', f.to);
    qs.set('page', f.page);
    qs.set('pageSize', 30);
    const d = await api('/admin/audit?' + qs.toString());
    const rows = d.items.length ? d.items.map((r) =>
      '<tr><td class="sub">' + fmt(r.at, true) + '</td><td><b>' + esc(r.user) + '</b></td><td>' + esc(r.action) + '</td>' +
      '<td>' + esc(r.entity || '') + '<span class="sub">' + esc(r.entityId || '') + '</span></td><td>' + esc(r.placeId ? placeName(r.placeId) : '—') + '</td>' +
      '<td class="sub" style="max-width:260px;word-break:break-all">' + esc(JSON.stringify(r.payload || {}).slice(0, 160)) + '</td></tr>'
    ).join('') : '<tr><td colspan="6" class="empty">没有符合条件的日志</td></tr>';
    const totalPages = Math.max(1, Math.ceil(d.total / d.pageSize));
    view().innerHTML = '<div class="card"><div class="toolbar">' +
      '<input class="grow" data-filter="audit-q" placeholder="搜索操作 / 对象 / 用户" value="' + esc(f.q) + '" />' +
      '<select data-filter="audit-entity">' + options([{ value: '', label: '全部对象' }, { value: 'incident', label: '事件' }, { value: 'vehicle', label: '车辆' }, { value: 'aed', label: 'AED' }, { value: 'volunteer', label: '志愿者' }, { value: 'task', label: '任务' }, { value: 'user', label: '用户' }, { value: 'role', label: '角色' }, { value: 'place', label: '辖区' }, { value: 'setting', label: '设置' }, { value: 'notification', label: '通知' }], f.entity) + '</select>' +
      '<input type="date" data-filter="audit-from" value="' + esc(f.from) + '" />' +
      '<input type="date" data-filter="audit-to" value="' + esc(f.to) + '" />' +
      '<div class="spacer"></div><span class="subtle">共 ' + d.total + ' 条</span></div>' +
      '<table><thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>对象</th><th>辖区</th><th>参数</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pager"><span>第 ' + d.page + '/' + totalPages + ' 页</span><div class="btns">' +
      '<button class="act" data-act="page" data-dir="-1" ' + (f.page <= 1 ? 'disabled' : '') + '>上一页</button>' +
      '<button class="act" data-act="page" data-dir="1" ' + (f.page >= totalPages ? 'disabled' : '') + '>下一页</button></div></div></div>';
  }

  /* ---------------- 设置 ---------------- */
  async function renderSettings() {
    const [s, legal, ai] = await Promise.all([
      api('/admin/settings'),
      api('/legal/current').catch(() => null),
      api('/assistant/status').catch(() => null)
    ]);
    view().innerHTML =
      '<div class="grid2">' +
        '<div class="card"><div class="card-head"><h2>高德地图</h2><span>Web 端 JS API</span></div><div class="card-body">' +
          '<div class="form-grid">' + field('JS API Key', '<input id="setAmapKey" value="' + esc(s.amapKey || '') + '" placeholder="高德控制台 Web端(JS API) Key" />') +
          field('安全密钥', '<input id="setAmapSecret" value="' + esc(s.amapSecurityCode || '') + '" placeholder="securityJsCode" />') + '</div>' +
          '<div class="note" style="margin-top:10px">在高德开放平台创建「Web 端 (JS API)」应用，绑定本站域名后填入。保存后刷新地图页面生效。</div>' +
          '<div class="divider"></div><div class="form-grid">' + field('平台名称', '<input id="setOrgName" value="' + esc(s.organizationName || '') + '" />') +
          field('手机推送', '<select id="setPush"><option value="1"' + (s.pushEnabled ? ' selected' : '') + '>开启</option><option value="0"' + (!s.pushEnabled ? ' selected' : '') + '>关闭</option></select>') + '</div>' +
          '<div style="margin-top:14px"><button class="primary" data-act="settings-save">保存设置</button></div>' +
        '</div></div>' +
        '<div class="card"><div class="card-head"><h2>用户协议</h2><span>当前 v' + esc(legal ? legal.version : '—') + '</span></div><div class="card-body">' +
          '<div class="field"><label>新版本号</label><input id="legalVersion" placeholder="例如 1.2" /></div>' +
          '<div class="field"><label>协议正文</label><textarea id="legalBody" style="min-height:150px"></textarea></div>' +
          '<button class="primary" data-act="legal-publish">发布新版本</button>' +
        '</div></div>' +
      '</div>' +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h2>云通信 · 号码隐私保护</h2><span>' + (s.telephony && s.telephony.configured ? '已配置' : '未配置（系统直拨）') + '</span></div><div class="card-body">' +
        '<div class="form-grid">' +
          field('服务商', '<select id="telProvider"><option value="system"' + (!s.telephony || s.telephony.provider !== 'aliyun' ? ' selected' : '') + '>系统直拨</option><option value="aliyun"' + (s.telephony && s.telephony.provider === 'aliyun' ? ' selected' : '') + '>阿里云隐私号（AXB）</option></select>') +
          field('号码池 PoolKey', '<input id="telPool" value="' + esc(s.telephony ? s.telephony.poolKey || '' : '') + '" placeholder="阿里云号码隐私保护号码池 Key" />') +
          field('AccessKey ID', '<input id="telAk" placeholder="' + esc(s.telephony && s.telephony.accessKeyId ? '已保存 ' + s.telephony.accessKeyId : 'LTAI...') + '" />') +
          field('AccessKey Secret', '<input id="telSk" type="password" placeholder="' + (s.telephony && s.telephony.accessKeyId ? '已保存，留空则不修改' : '请输入 AccessKey Secret') + '" />') +
          field('地域 RegionId', '<input id="telRegion" value="' + esc(s.telephony ? s.telephony.regionId || 'cn-hangzhou' : 'cn-hangzhou') + '" />') +
          field('隐私号有效期（分钟）', '<input id="telExpire" type="number" min="5" max="1440" value="' + esc(s.telephony ? s.telephony.expireMinutes || 30 : 30) + '" />') +
          field('通话录音', '<select id="telRecord"><option value="0"' + (!s.telephony || !s.telephony.recording ? ' selected' : '') + '>关闭</option><option value="1"' + (s.telephony && s.telephony.recording ? ' selected' : '') + '>开启（号码池需支持）</option></select>') +
          field('回调密钥', '<input id="telToken" value="' + esc(s.telephony ? s.telephony.callbackToken || '' : '') + '" placeholder="自定义随机字符串" />') +
        '</div>' +
        '<div class="note" style="margin-top:10px">未配置时保持系统直拨。配置后平台自动申请隐私号 X，求救者与救援人员拨打 X 接通，双方真实号码不暴露；呼叫失败会自动回退直拨。回调地址：<code>/api/v1/webhooks/telephony/aliyun?token=你的回调密钥</code>，用于接收通话状态与录音地址。</div>' +
        '<div style="margin-top:12px"><button class="primary" data-act="telephony-save">保存云通信设置</button></div>' +
      '</div></div>' +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h2>AI 急救助手</h2><span>' + (s.ai && s.ai.hasKey ? '已配置密钥 · ' + esc(s.ai.model) : '未配置密钥 · 本地知识库') + '</span></div><div class="card-body">' +
        '<div class="form-grid">' +
          field('服务商', '<input id="aiProvider" value="' + esc(s.ai ? s.ai.provider : 'deepseek') + '" placeholder="deepseek" />') +
          field('模型', '<input id="aiModel" value="' + esc(s.ai ? s.ai.model : 'deepseek-chat') + '" placeholder="deepseek-chat" />') +
          field('接口地址', '<input id="aiBaseUrl" value="' + esc(s.ai ? s.ai.baseUrl : 'https://api.deepseek.com') + '" placeholder="https://api.deepseek.com" />') +
          field('API Key', '<input id="aiApiKey" type="password" placeholder="' + (s.ai && s.ai.hasKey ? '已保存，留空则不修改' : 'sk-...') + '" />') +
        '</div>' +
        '<div class="note" style="margin-top:10px">密钥保存在后台设置中，服务端优先读取后台配置；环境变量 <code>DEEPSEEK_API_KEY</code>、<code>AI_BASE_URL</code>、<code>AI_MODEL</code> 作为兜底。未配置时助手自动使用本地 12 类急救知识库，情景演练使用内置剧本。</div>' +
        '<div style="margin-top:12px"><button class="primary" data-act="ai-save">保存 AI 设置</button></div>' +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h2>数据维护</h2><span>危险操作</span></div><div class="card-body">' +
        '<div class="note">清理只删除业务流水，保留用户、组织、车辆、AED 与任务主数据。清理后不可恢复，请确认已完成备份。</div>' +
        '<div class="checks" style="margin:12px 0">' +
          [['incidents', '急救事件与调度记录'], ['notifications', '站内通知与推送记录'], ['tasks', '任务报名与签到记录'], ['devices', '设备告警与同步记录'], ['audit', '审计日志']]
            .map(([k, label]) => '<label><input type="checkbox" class="clearTarget" value="' + k + '"/> ' + label + '</label>').join('') +
        '</div>' +
        '<div class="field" style="max-width:320px"><label>输入 CLEAR 确认</label><input id="clearConfirm" placeholder="CLEAR" /></div>' +
        '<button class="danger-btn" data-act="settings-clear">清空所选数据</button>' +
      '</div></div>';
  }

  /* ---------------- 加载状态与提示 ---------------- */
  function setUnread(n) {
    const dot = $('#bellDot');
    if (!dot) return;
    if (n > 0) { dot.textContent = n > 99 ? '99+' : String(n); dot.classList.remove('hidden'); }
    else dot.classList.add('hidden');
  }
  async function loadUnread() {
    if (!has('notification.view') || !state.token) return;
    try { const d = await api('/admin/notifications/unread-count'); setUnread(d.unread); } catch (e) { /* ignore */ }
  }

  /* ---------------- 事件委托 ---------------- */
  const ACTIONS = {
    'modal-close': () => closeModal(),
    'goto': (el) => switchPanel(el.dataset.panel),
    'page': () => {
      const key = state.panel === 'users' ? 'users' : state.panel === 'audit' ? 'audit' : state.panel === 'incidents' ? 'incidents' : null;
      if (!key) return;
      state.filters[key].page = Math.max(1, state.filters[key].page + Number(el.dataset.dir));
      PANELS[state.panel]();
    },
    'incident-detail': (el) => incidentDetail(el.dataset.id),
    'incident-dispatch': (el) => incidentDetail(el.dataset.id),
    'incident-close': (el) => incidentDetail(el.dataset.id),
    'do-dispatch': (el) => ACTIONS._dispatch(el.dataset.id),
    'do-close': (el) => ACTIONS._close(el.dataset.id),
    'do-cancel': (el) => ACTIONS._cancel(el.dataset.id),
    'incident-note': (el) => {
      openModal('添加调度备注', '<div class="field"><label>备注内容</label><textarea id="onlyNote" style="min-height:100px"></textarea></div>',
        '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="noteSave">保存备注</button>');
      $('#noteSave').onclick = async () => {
        try {
          await api('/admin/incidents/' + encodeURIComponent(el.dataset.id) + '/note', { method: 'POST', body: { note: $('#onlyNote').value.trim() } });
          toast('备注已添加'); closeModal(); incidentDetail(el.dataset.id);
        } catch (e) { toast(e.message); }
      };
    },
    'incident-call': async (el) => {
      try {
        const c = await api('/incidents/' + encodeURIComponent(el.dataset.id) + '/call', { method: 'POST', body: { purpose: '管理员联系求救者' } });
        if (c.mode === 'privacy') toast('隐私号 ' + c.virtualNumber + '，正在拨号（双方号码不显示）');
        else toast(c.warning || ('正在呼叫 ' + c.name + ' ' + c.phone));
        window.location.href = c.telUrl;
        setTimeout(() => incidentDetail(el.dataset.id), 1200);
      } catch (e) { toast(e.message); }
    },
    'export-incidents': () => {
      const f = state.filters.incidents;
      const qs = new URLSearchParams();
      if (f.status) qs.set('status', f.status);
      if (f.placeId) qs.set('placeId', f.placeId);
      fetch(API + '/admin/export/incidents.csv?' + qs.toString(), { headers: { Authorization: 'Bearer ' + state.token } })
        .then((r) => { if (!r.ok) throw new Error('导出失败'); return r.blob(); })
        .then((blob) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'incidents.csv';
          a.click();
          URL.revokeObjectURL(a.href);
        })
        .catch((e) => toast(e.message));
    },
    'vehicle-add': () => vehicleModal(null),
    'vehicle-edit': async (el) => {
      const d = await api('/admin/vehicles');
      const v = d.items.find((x) => x.id === el.dataset.id);
      if (v) vehicleModal(v);
    },
    'vehicle-delete': async (el) => {
      confirmModal('删除车辆', '删除后不可恢复，确定删除该车辆？', '删除', async () => {
        await api('/admin/vehicles/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('车辆已删除'); renderVehicles();
      }, true);
    },
    'vehicle-command': async (el) => {
      try {
        await api('/admin/vehicles/' + encodeURIComponent(el.dataset.id) + '/commands', { method: 'POST', body: { command: el.dataset.cmd } });
        toast('指令已下发'); renderVehicles();
      } catch (e) { toast(e.message); }
    },
    'vehicle-position': async (el) => {
      const d = await api('/admin/vehicles');
      const v = d.items.find((x) => x.id === el.dataset.id);
      if (v) positionModal(v);
    },
    'vol-approve': async (el) => {
      confirmModal('审核通过', '确认该志愿者资质审核通过？通过后可开启值守。', '通过', async () => {
        await api('/admin/volunteers/' + encodeURIComponent(el.dataset.id) + '/verify', { method: 'POST', body: { decision: 'approved' } });
        toast('已审核通过'); renderVolunteers();
      });
    },
    'vol-reject': (el) => {
      confirmModal('驳回申请', '确认驳回该志愿者申请？', '驳回', async () => {
        await api('/admin/volunteers/' + encodeURIComponent(el.dataset.id) + '/verify', { method: 'POST', body: { decision: 'rejected' } });
        toast('已驳回'); renderVolunteers();
      }, true);
    },
    'vol-edit': async (el) => {
      const d = await api('/admin/volunteers');
      const v = d.items.find((x) => x.id === el.dataset.id);
      if (v) volunteerEditModal(v);
    },
    'task-add': () => taskModal(null),
    'task-edit': async (el) => {
      const d = await api('/admin/tasks');
      const t = d.items.find((x) => x.id === el.dataset.id);
      if (t) taskModal(t);
    },
    'task-delete': (el) => {
      confirmModal('删除任务', '确认删除该任务？进行中的任务无法删除。', '删除', async () => {
        await api('/admin/tasks/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('任务已删除'); renderTasks();
      }, true);
    },
    'task-assignments': async (el) => {
      const d = await api('/admin/tasks');
      const t = d.items.find((x) => x.id === el.dataset.id);
      if (t) taskAssignments(t);
    },
    'aed-add': () => aedModal(null),
    'aed-edit': async (el) => {
      const d = await api('/admin/aeds');
      const a = d.items.find((x) => x.id === el.dataset.id);
      if (a) aedModal(a);
    },
    'aed-delete': (el) => {
      confirmModal('删除 AED', '删除后不可恢复，确认删除该设备？', '删除', async () => {
        await api('/admin/aeds/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('设备已删除'); renderAeds();
      }, true);
    },
    'aed-inspect': async (el) => {
      const d = await api('/admin/aeds');
      const a = d.items.find((x) => x.id === el.dataset.id);
      if (a) aedInspectModal(a);
    },
    'aed-history': async (el) => {
      const d = await api('/admin/aeds');
      const a = d.items.find((x) => x.id === el.dataset.id);
      if (a) aedHistory(a);
    },
    'device-add': () => deviceModal(null),
    'device-edit': async (el) => {
      const d = await api('/admin/devices/' + encodeURIComponent(el.dataset.id));
      if (d && d.device) deviceModal(d.device);
    },
    'device-detail': (el) => deviceDetail(el.dataset.id),
    'device-delete': (el) => {
      confirmModal('删除智能设备', '删除后遥测与告警记录一并清除，确认继续？', '删除', async () => {
        await api('/admin/devices/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('设备已删除'); renderDevices();
      }, true);
    },
    'training-add': () => trainingModal(null),
    'training-edit': async (el) => {
      const d = await api('/admin/training/sessions');
      const s = d.items.find((x) => x.id === el.dataset.id);
      if (s) trainingModal(s);
    },
    'training-delete': (el) => {
      confirmModal('删除培训期次', '删除后报名记录一并删除，确认继续？', '删除', async () => {
        await api('/admin/training/sessions/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('培训已删除'); renderTraining();
      }, true);
    },
    'training-enrollments': async (el) => {
      const d = await api('/admin/training/sessions');
      const s = d.items.find((x) => x.id === el.dataset.id);
      if (s) trainingEnrollments(s);
    },
    'training-complete': (el) => {
      confirmModal('标记结业', '确认将该学员标记为已结业？', '确认', async () => {
        await api('/admin/training/enrollments/' + encodeURIComponent(el.dataset.id) + '/complete', { method: 'POST' });
        toast('已标记结业'); closeModal(); renderTraining();
      });
    },
    'ann-add': () => announcementModal(null),
    'ann-edit': async (el) => {
      const d = await api('/admin/announcements');
      const a = d.items.find((x) => x.id === el.dataset.id);
      if (a) announcementModal(a);
    },
    'ann-delete': (el) => {
      confirmModal('删除公告', '确认删除该公告？', '删除', async () => {
        await api('/admin/announcements/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('公告已删除'); renderContent();
      }, true);
    },
    'quiz-add': () => quizModal(null),
    'quiz-edit': async (el) => {
      const d = await api('/admin/quiz/questions');
      const q = d.items.find((x) => x.id === el.dataset.id);
      if (q) quizModal(q);
    },
    'quiz-delete': (el) => {
      confirmModal('删除题目', '确认删除该题目？', '删除', async () => {
        await api('/admin/quiz/questions/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('题目已删除'); renderContent();
      }, true);
    },
    'rs-view': (el) => openRescuerImage(el),
    'rs-review': async (el) => {
      const a = await api('/admin/rescuer-applications/' + encodeURIComponent(el.dataset.id));
      rescuerReviewModal(a);
    },
    'place-add': () => placeModal(null, ''),
    'place-add-child': (el) => placeModal(null, el.dataset.id),
    'place-edit': async (el) => {
      const d = await api('/admin/places');
      const p = d.items.find((x) => x.id === el.dataset.id);
      if (p) placeModal(p);
    },
    'place-delete': (el) => {
      confirmModal('删除辖区', '仅当辖区没有下级、用户、车辆、AED、志愿者和任务时才能删除。', '删除', async () => {
        await api('/admin/places/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
        toast('辖区已删除'); state.places = null; renderPlaces();
      }, true);
    },
    'user-add': () => userModal(),
    'user-roles': async (el) => {
      const d = await api('/admin/users?pageSize=100');
      const u = d.items.find((x) => x.id === el.dataset.id);
      if (u) userRolesModal(u);
    },
    'user-password': (el) => {
      openModal('重置密码', '<div class="field"><label>新密码（至少 8 位）</label><input id="newPwd" type="password" /></div>',
        '<button class="ghost" data-act="modal-close">取消</button><button class="primary" id="pwdSave">确认重置</button>');
      $('#pwdSave').onclick = async () => {
        try {
          await api('/admin/users/' + encodeURIComponent(el.dataset.id) + '/password', { method: 'POST', body: { password: $('#newPwd').value } });
          toast('密码已重置，旧登录已失效'); closeModal();
        } catch (e) { toast(e.message); }
      };
    },
    'user-toggle': (el) => {
      const disabled = el.dataset.disabled === '1';
      confirmModal(disabled ? '禁用用户' : '启用用户', disabled ? '禁用后该账号立即退出且无法登录。' : '确认恢复该账号登录？', disabled ? '禁用' : '启用', async () => {
        await api('/admin/users/' + encodeURIComponent(el.dataset.id), { method: 'PATCH', body: { disabled } });
        toast(disabled ? '账号已禁用' : '账号已启用'); renderUsers();
      }, disabled);
    },
    'role-add': async () => {
      if (!state.permissionModules) state.permissionModules = (await api('/admin/permissions')).modules;
      roleModal(null);
    },
    'role-edit': async (el) => {
      if (!state.permissionModules) state.permissionModules = (await api('/admin/permissions')).modules;
      const roles = await getRoles(true);
      const r = roles.find((x) => x.code === el.dataset.code);
      if (r) roleModal(r);
    },
    'role-view': (el) => roleView(el.dataset.code),
    'role-delete': (el) => {
      confirmModal('删除角色', '仅未被用户使用的自定义角色可以删除。', '删除', async () => {
        await api('/admin/roles/' + encodeURIComponent(el.dataset.code), { method: 'DELETE' });
        toast('角色已删除'); rolesCache = null; renderRoles();
      }, true);
    },
    'notif-read': async (el) => {
      await api('/admin/notifications/' + encodeURIComponent(el.dataset.id) + '/read', { method: 'POST' }).catch(() => {});
      renderNotifications();
    },
    'notif-readall': async () => {
      await api('/admin/notifications/read-all', { method: 'POST' }).catch(() => {});
      renderNotifications();
    },
    'notif-send': async () => {
      if (!rolesCache) await getRoles(true);
      notifyModal();
    },
    'settings-save': async () => {
      try {
        await api('/admin/settings', {
          method: 'PUT', body: {
            amapKey: $('#setAmapKey').value.trim(), amapSecurityCode: $('#setAmapSecret').value.trim(),
            organizationName: $('#setOrgName').value.trim(), pushEnabled: $('#setPush').value === '1'
          }
        });
        toast('设置已保存');
      } catch (e) { toast(e.message); }
    },
    'ai-save': async () => {
      const payload = { ai: {
        provider: $('#aiProvider').value.trim() || 'deepseek',
        model: $('#aiModel').value.trim() || 'deepseek-chat',
        baseUrl: $('#aiBaseUrl').value.trim() || 'https://api.deepseek.com'
      } };
      const key = $('#aiApiKey').value.trim();
      if (key) payload.ai.apiKey = key;
      try {
        await api('/admin/settings', { method: 'PUT', body: payload });
        toast('AI 设置已保存');
        renderSettings();
      } catch (e) { toast(e.message); }
    },
    'telephony-save': async () => {
      const t = {
        provider: $('#telProvider').value,
        poolKey: $('#telPool').value.trim(),
        regionId: $('#telRegion').value.trim(),
        expireMinutes: Number($('#telExpire').value) || 30,
        recording: $('#telRecord').value === '1',
        callbackToken: $('#telToken').value.trim()
      };
      const ak = $('#telAk').value.trim();
      const sk = $('#telSk').value.trim();
      if (ak) t.accessKeyId = ak;
      if (sk) t.accessKeySecret = sk;
      try {
        await api('/admin/settings', { method: 'PUT', body: { telephony: t } });
        toast(t.provider === 'aliyun' ? '云通信设置已保存' : '已切换为系统直拨');
        renderSettings();
      } catch (e) { toast(e.message); }
    },
    'legal-publish': async () => {
      try {
        await api('/admin/legal', { method: 'POST', body: { version: $('#legalVersion').value.trim(), body: $('#legalBody').value.trim() } });
        toast('协议版本已发布'); renderSettings();
      } catch (e) { toast(e.message); }
    },
    'settings-clear': () => {
      const targets = Array.from(document.querySelectorAll('.clearTarget:checked')).map((x) => x.value);
      if (!targets.length) { toast('请选择要清理的数据'); return; }
      const code = $('#clearConfirm') ? $('#clearConfirm').value.trim() : '';
      if (code !== 'CLEAR') { toast('请输入 CLEAR 确认'); return; }
      confirmModal('清空业务数据', '将清空所选数据且不可恢复，请再次确认。', '确认清空', async () => {
        await api('/admin/maintenance/clear', { method: 'POST', body: { confirm: code, targets } });
        toast('数据已清理'); renderSettings();
      }, true);
    },
    'refresh-map': () => renderMap(),
    'map-toggle': (el) => {
      const kind = el.dataset.kind;
      if (!state.mapKinds) state.mapKinds = { incident: true, vehicle: true, aed: true };
      if (kind === 'all') {
        state.mapKinds = { incident: true, vehicle: true, aed: true };
      } else {
        state.mapKinds[kind] = !mapKindOn(kind);
      }
      updateMapVisibility();
    },
    'map-focus': (el) => {
      const p = (state.mapPoints || []).find((x) => x.kind === el.dataset.kind && x.id === el.dataset.id);
      if (!p || !state.map) return;
      if (!mapKindOn(p.kind)) {
        state.mapKinds[p.kind] = true;
        updateMapVisibility();
      }
      state.map.setZoomAndCenter(15, [p.lng, p.lat], false, 320);
      openMapPoint(p);
    },
    'map-refit': () => {
      if (!state.map) return;
      const visible = (state.mapObjects || []).filter((o) => mapKindOn(o.point.kind));
      if (visible.length === 1) state.map.setZoomAndCenter(15, [visible[0].point.lng, visible[0].point.lat]);
      else if (visible.length > 1) state.map.setFitView(visible.map((o) => o.marker), false, [80, 80, 80, 80]);
    },
    '_dispatch': async (id) => {
      const vehicleId = $('#dspVehicle') ? $('#dspVehicle').value : '';
      const volunteerId = $('#dspVol') ? $('#dspVol').value : '';
      try {
        await api('/admin/incidents/' + encodeURIComponent(id) + '/dispatch', { method: 'POST', body: { vehicleId: vehicleId || null, volunteerId: volunteerId || null } });
        toast('派车成功'); closeModal(); renderIncidents();
      } catch (e) { toast(e.message); }
    },
    '_close': async (id) => {
      const note = $('#incNote') ? $('#incNote').value : '';
      try {
        await api('/admin/incidents/' + encodeURIComponent(id) + '/close', { method: 'POST', body: { note } });
        toast('事件已结案'); closeModal(); renderIncidents();
      } catch (e) { toast(e.message); }
    },
    '_cancel': (id) => {
      const reason = $('#incNote') && $('#incNote').value ? $('#incNote').value : '';
      confirmModal('取消事件', '确认取消该急救事件？', '确认取消', async () => {
        await api('/admin/incidents/' + encodeURIComponent(id) + '/cancel', { method: 'POST', body: { reason } });
        toast('事件已取消'); closeModal(); renderIncidents();
      }, true);
    }
  };

  document.addEventListener('click', async (e) => {
    const nav = e.target.closest('.nav-btn');
    if (nav) { switchPanel(nav.dataset.panel); return; }
    if (e.target.id === 'modal' || e.target.closest('#modalClose')) { closeModal(); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACTIONS[el.dataset.act];
    if (!fn) return;
    try { await fn(el); } catch (err) { toast(err.message); }
  });

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-filter]');
    if (!el) return;
    const key = el.dataset.filter;
    const f = state.filters;
    if (key === 'incident-status') { f.incidents.status = el.value; f.incidents.page = 1; renderIncidents(); }
    if (key === 'incident-place') { f.incidents.placeId = el.value; f.incidents.page = 1; renderIncidents(); }
    if (key === 'incident-q') { f.incidents.q = el.value.trim(); f.incidents.page = 1; renderIncidents(); }
    if (key === 'vehicle-place') { f.vehicles.placeId = el.value; renderVehicles(); }
    if (key === 'vol-pending') { f.volunteers.pending = el.value; renderVolunteers(); }
    if (key === 'vol-place') { f.volunteers.placeId = el.value; renderVolunteers(); }
    if (key === 'task-place') { f.tasks.placeId = el.value; renderTasks(); }
    if (key === 'task-status') { f.tasks.status = el.value; renderTasks(); }
    if (key === 'aed-place') { f.aeds.placeId = el.value; renderAeds(); }
    if (key === 'aed-status') { f.aeds.status = el.value; renderAeds(); }
    if (key === 'device-place') { f.devices.placeId = el.value; renderDevices(); }
    if (key === 'device-type') { f.devices.type = el.value; renderDevices(); }
    if (key === 'device-status') { f.devices.status = el.value; renderDevices(); }
    if (key === 'user-q') { f.users.q = el.value.trim(); f.users.page = 1; renderUsers(); }
    if (key === 'user-role') { f.users.role = el.value; f.users.page = 1; renderUsers(); }
    if (key === 'audit-q') { f.audit.q = el.value.trim(); f.audit.page = 1; renderAudit(); }
    if (key === 'audit-entity') { f.audit.entity = el.value; f.audit.page = 1; renderAudit(); }
    if (key === 'audit-from') { f.audit.from = el.value; f.audit.page = 1; renderAudit(); }
    if (key === 'audit-to') { f.audit.to = el.value; f.audit.page = 1; renderAudit(); }
    if (key === 'notif-level') { f.notifications.level = el.value; renderNotifications(); }
  });

  /* ---------------- 登录与启动 ---------------- */
  async function boot() {
    if (!state.token) return showGate();
    try {
      const me = await api('/auth/me');
      state.user = me;
      state.permissions = me.permissions || [];
      if (!state.permissions.length) {
        localStorage.removeItem(TOKEN_KEY);
        state.token = '';
        $('#loginErr').textContent = '该账号没有后台管理权限';
        return showGate();
      }
      showApp();
      $('#whoName').textContent = me.name;
      $('#whoRole').textContent = (me.roles || []).map((r) => roleName(r.role)).join(' / ');
      await getPlaces(true).catch(() => {});
      const first = NAV.flatMap((g) => g.items).find((i) => has(i.perm));
      switchPanel(first ? first.key : 'overview');
      connectSSE();
      loadUnread();
      clearInterval(state.unreadTimer);
      state.unreadTimer = setInterval(loadUnread, 60000);
    } catch (e) { showGate(); }
  }

  function connectSSE() {
    if (state.sse) state.sse.close();
    if (!window.EventSource || !state.token) return;
    state.sse = new EventSource(API + '/events?token=' + encodeURIComponent(state.token));
    const refresh = () => {
      clearTimeout(state.refreshTimer);
      state.refreshTimer = setTimeout(() => {
        if (state.panel !== 'map') PANELS[state.panel]();
        loadUnread();
      }, 900);
    };
    state.sse.onmessage = refresh;
    ['incident.updated', 'vehicle.updated', 'task.updated', 'aed.updated'].forEach((evt) => state.sse.addEventListener(evt, refresh));
  }

  $('#loginBtn').addEventListener('click', async () => {
    $('#loginErr').textContent = '';
    const account = $('#account').value.trim();
    const password = $('#password').value;
    if (!account || !password) { $('#loginErr').textContent = '请输入账号与密码'; return; }
    try {
      const res = await fetch(API + '/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'include', body: JSON.stringify({ account, password })
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.message || '登录失败');
      if (!d.data.user.permissions || !d.data.user.permissions.length) {
        throw new Error('该账号没有后台管理权限');
      }
      state.token = d.data.token;
      localStorage.setItem(TOKEN_KEY, state.token);
      state.user = d.data.user;
      state.permissions = d.data.user.permissions;
      showApp();
      $('#whoName').textContent = state.user.name;
      $('#whoRole').textContent = (state.user.roles || []).map((r) => roleName(r.role)).join(' / ');
      await getPlaces(true).catch(() => {});
      switchPanel('overview');
      connectSSE();
      loadUnread();
    } catch (e) { $('#loginErr').textContent = e.message; }
  });
  $('#password').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#loginBtn').click(); });

  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    localStorage.removeItem(TOKEN_KEY);
    state.token = '';
    state.user = null;
    state.permissions = [];
    showGate();
  });
  $('#bellBtn').addEventListener('click', () => {
    if (has('notification.view')) switchPanel('notifications');
  });

  window.addEventListener('online', () => { $('#offlineBanner').classList.remove('show'); if (state.user) PANELS[state.panel](); });
  window.addEventListener('offline', () => $('#offlineBanner').classList.add('show'));

  /* 面板注册（放在最后，确保函数已定义） */
  const PANELS = {
    overview: renderOverview,
    incidents: renderIncidents,
    map: renderMap,
    vehicles: renderVehicles,
    volunteers: renderVolunteers,
    tasks: renderTasks,
    aeds: renderAeds,
    devices: renderDevices,
    training: renderTraining,
    content: renderContent,
    places: renderPlaces,
    rescuer: renderRescuers,
    users: renderUsers,
    roles: renderRoles,
    notifications: renderNotifications,
    audit: renderAudit,
    settings: renderSettings
  };

  boot();
})();
