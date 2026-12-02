/* 救在身边 · 交互演示 */
(function () {
  'use strict';

  /* ================= 数据（共享自 data.js） ================= */
  const SCENARIOS = window.JJ_DATA.scenarios;

  const CONTACTS = [
    { name: '李秀兰', rel: '母亲', phone: '138 **** 6621', color: 'av-1' },
    { name: '陈刚', rel: '哥哥', phone: '139 **** 0318', color: 'av-2' }
  ];

  const COURSES = [
    {
      id: 'cpr', title: '心肺复苏（CPR）', tag: '必学', cat: 'cpr', time: '4 分钟', icon: 'heart',
      palette: 't-red', desc: '心脏骤停后的黄金 4 分钟，规范的胸外按压能让生存率提高 2–3 倍。',
      progress: 100,
      steps: [
        { t: '判断意识与呼吸', d: '轻拍双肩、大声呼唤，同时观察胸廓起伏 5–10 秒。无反应、无正常呼吸即为心脏骤停。', tip: '确认时间不要超过 10 秒' },
        { t: '呼救并取来 AED', d: '大声呼救，指定一人拨打 120，指定另一人去取最近的 AED，施救者不要离开。' },
        { t: '胸外按压', d: '双手交叠，掌根置于两乳头连线中点，垂直下压 5–6 cm，频率 100–120 次/分，每次让胸廓充分回弹。', tip: '可打开节拍器跟练' },
        { t: '人工呼吸与除颤', d: '仰头抬颏开放气道，按压与通气 30:2；AED 到达后立即开机，按语音提示操作。' }
      ],
      quiz: { q: '成人胸外按压的深度应为？', options: ['2–3 厘米', '5–6 厘米', '8–10 厘米'], answer: 1, exp: '成人按压深度 5–6 厘米，频率 100–120 次/分，按压后要让胸廓充分回弹。' }
    },
    {
      id: 'choke', title: '海姆立克急救法', tag: '必学', cat: 'choke', time: '3 分钟', icon: 'alert',
      palette: 't-amber', desc: '气道被异物完全阻塞时，4 分钟内就可能危及生命，识别与冲击同样重要。',
      progress: 60,
      steps: [
        { t: '识别完全梗阻', d: '患者双手抓住喉咙、无法说话或咳嗽、面色发绀，是典型的气道完全梗阻表现。', tip: '能咳嗽说明还没完全堵住' },
        { t: '鼓励用力咳嗽', d: '如果患者还能咳嗽，鼓励其用力咳嗽排出异物，不要拍背或伸手抠挖。' },
        { t: '实施腹部冲击', d: '站到患者身后，一手握拳置于肚脐上方两指处，另一手包住拳头，快速向内、向上冲击。' },
        { t: '特殊人群处理', d: '1 岁以下婴儿采用背部拍击 + 胸部按压；孕妇或肥胖者改用胸部冲击；患者失去意识立即 CPR。' }
      ],
      quiz: { q: '成人海姆立克腹部冲击的正确位置是？', options: ['肚脐正下方', '肚脐上方两指处', '胸骨正中间'], answer: 1, exp: '拳眼应放在肚脐上方两指处，快速向内向上冲击，利用胸腔压力排出异物。' }
    },
    {
      id: 'aed', title: 'AED 自动体外除颤器', tag: '必学', cat: 'cpr', time: '5 分钟', icon: 'zap',
      palette: 't-green', desc: 'AED 是“傻瓜式”救命设备，开机后跟着语音提示做，谁都能操作。',
      progress: 0,
      steps: [
        { t: '开机并取出设备', d: '打开 AED 电源，按语音提示取出电极片，同时让周围人散开。' },
        { t: '贴好两片电极片', d: '一片贴在右锁骨下方，另一片贴在左乳头外侧，皮肤潮湿时先擦干。' },
        { t: '等待分析心律', d: '分析时任何人不要接触患者，AED 会判断是否需要电击。' },
        { t: '电击后继续按压', d: '提示电击时确认无人接触后按下按钮，随后立即继续胸外按压，每 2 分钟重新分析。' }
      ],
      quiz: { q: 'AED 电极片的标准粘贴位置是？', options: ['右锁骨下 + 左乳头外侧', '两个乳头正上方', '腹部左右两侧'], answer: 0, exp: '标准位置为右锁骨下方与左乳头外侧，能让电流有效穿过心脏。' }
    },
    {
      id: 'bleed', title: '止血与包扎', tag: '实用', cat: 'trauma', time: '3 分钟', icon: 'droplet',
      palette: 't-blue', desc: '严重出血 5 分钟内就可能导致休克，直接压迫是最有效的第一反应。',
      progress: 30,
      steps: [
        { t: '直接压迫止血', d: '用干净纱布或毛巾直接压住伤口，持续用力 10 分钟以上，不要频繁掀开查看。' },
        { t: '加压包扎', d: '出血减缓后用绷带加压包扎，松紧以能插入一根手指为宜，并观察肢端颜色。' },
        { t: '填塞与抬高', d: '四肢大出血可填塞明胶海绵或干净敷料；在无骨折情况下抬高患肢。' },
        { t: '及时就医', d: '止血后尽快送医或拨打 120，记录受伤时间，不要自行取出扎入体内的异物。' }
      ],
      quiz: { q: '四肢大出血现场首选的处理方式是？', options: ['立即用绳子扎紧', '直接压迫止血', '用冷水反复冲洗'], answer: 1, exp: '直接压迫是最简单有效的止血方法，持续按压并加压包扎，必要时再考虑止血带。' }
    },
    {
      id: 'heat', title: '中暑与溺水救援', tag: '季节高发', cat: 'accident', time: '4 分钟', icon: 'activity',
      palette: 't-teal', desc: '高温与溺水是乡村、社区假期最常见的意外，正确的第一步决定预后。',
      progress: 0,
      steps: [
        { t: '迅速转移', d: '立即将中暑者移到阴凉通风处，解开衣物，避免继续暴晒。' },
        { t: '物理降温', d: '用湿毛巾擦拭颈部、腋下、腹股沟，少量多次补充含盐饮品，意识不清者不要喂水。' },
        { t: '溺水先通气', d: '把溺水者救上岸后，先清理口鼻、开放气道并给予 2 次人工呼吸，不要先控水。' },
        { t: '侧卧防窒息', d: '有呼吸但意识不清者采取侧卧位，注意保暖，持续观察并等待专业救援。' }
      ],
      quiz: { q: '溺水者上岸后无呼吸，首先应该？', options: ['立即开放气道人工呼吸', '先倒挂控水', '先喂温水'], answer: 0, exp: '溺水核心问题是缺氧，应尽快开放气道并开始人工呼吸与胸外按压，控水会延误抢救。' }
    },
    {
      id: 'child', title: '儿童与婴儿急救', tag: '进阶', cat: 'accident', time: '5 分钟', icon: 'users',
      palette: 't-violet', desc: '儿童不是“缩小版成人”，按压位置、力度与异物处理手法都不同。',
      progress: 0,
      steps: [
        { t: '判断反应', d: '轻拍足底或肩部并呼唤，观察是否有反应和正常呼吸，同时让人拨打 120。' },
        { t: '婴儿心肺复苏', d: '两指按压两乳头连线中点下方，深度约 4 cm，频率 100–120 次/分，按压通气比 30:2。' },
        { t: '儿童气道异物', d: '1 岁以上儿童可用腹部冲击；1 岁以内婴儿采用 5 次背部拍击 + 5 次胸部按压循环。' },
        { t: '及时送医', d: '即使症状缓解也应就医检查，途中持续观察意识与呼吸。' }
      ],
      quiz: { q: '1 岁以内婴儿心肺复苏的按压位置是？', options: ['两乳头连线中点下方', '胸骨最下端剑突处', '腹部正中'], answer: 0, exp: '婴儿用两指按压两乳头连线中点下方，避开剑突，深度约 4 cm。' }
    }
  ];

  /* 智能急救车（共享自 data.js） */
  const VEHICLES = window.JJ_DATA.vehicles;

  const VEHICLE_STATUS = {
    patrol: { label: '巡逻中', cls: 'patrol' },
    charging: { label: '充电中', cls: 'charging' },
    dispatch: { label: '出警中', cls: 'dispatch' }
  };

  const SUPPLY_ITEMS = [
    ['aed', 'AED 除颤器', 'zap'],
    ['oxygen', '氧气袋', 'volume'],
    ['bandage', '止血包', 'droplet'],
    ['stretcher', '折叠担架', 'activity'],
    ['kit', '急救药箱', 'shield']
  ];

  /* ================= 状态与工具 ================= */
  const state = {
    scenario: 'village',
    tab: 'home',
    mapFilter: 'all',
    learnCat: 'all',
    contacts: CONTACTS.slice()
  };

  const device = {
    name: 'CareBand Pro',
    battery: 86,
    hr: 72,
    threshold: 120,
    confirm: 15,
    ring: true,
    vibrate: true
  };

  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));
  const icon = (n) => '<svg viewBox="0 0 24 24"><use href="#i-' + n + '"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const s = () => SCENARIOS[state.scenario];

  /* ================= 工程基础：存储与计时器 ================= */
  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        try { return JSON.parse(raw); } catch (e) { return raw; }
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    }
  };

  /* 按作用域集中管理弹层计时器，关闭时一次清理，避免残留回调 */
  const Timers = (() => {
    const map = new Map();
    const add = (scope, id) => {
      if (!map.has(scope)) map.set(scope, []);
      map.get(scope).push(id);
      return id;
    };
    const clear = (scope) => {
      (map.get(scope) || []).forEach((id) => { clearTimeout(id); clearInterval(id); });
      map.set(scope, []);
    };
    return {
      timeout: (scope, fn, ms) => add(scope, setTimeout(fn, ms)),
      interval: (scope, fn, ms) => add(scope, setInterval(fn, ms)),
      clear,
      clearAll: () => Array.from(map.keys()).forEach(clear)
    };
  })();

  /* ================= 本地数据键 ================= */
  const LEGAL_VERSION = window.JJ_DATA.legalVersion || '1.0';
  const LEGAL_KEY = 'jn_legal_v2';
  const HEALTH_KEY = 'jn_health_v1';
  const CARE_KEY = 'jn_care_v1';
  const VOL_KEY = 'jn_vol_v1';
  const AED_KEY = 'jn_aed_v1';

  const volState = Object.assign({ duty: false, hours: window.JJ_DATA.selfVolunteer.hours, accepted: [], done: [] }, Store.get(VOL_KEY, {}));
  const aedState = Store.get(AED_KEY, {});
  const saveVol = () => Store.set(VOL_KEY, volState);
  const saveAed = () => Store.set(AED_KEY, aedState);

  /* ================= PWA 与离线同步 ================= */
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
  });

  function outboxPending() {
    return window.JJ_API ? window.JJ_API.pending() : 0;
  }

  function syncNow(silent) {
    if (!window.JJ_API) return;
    window.JJ_API.flush().then((r) => {
      if (silent) return;
      if (r.mode === 'local') toast('演示环境：' + r.pending + ' 条记录已保存在本机，接入后端后自动上传');
      else if (r.mode === 'empty') toast('没有待同步记录');
      else if (r.mode === 'offline') toast('当前离线，恢复网络后会自动同步');
      else toast('已同步 ' + r.synced + ' 条，剩余 ' + r.pending + ' 条');
      if (state.tab === 'profile') renderProfile();
    });
  }

  window.addEventListener('online', () => {
    document.body.classList.remove('is-offline');
    announce('网络已恢复');
    toast('网络已恢复，正在同步离线记录');
    syncNow(true);
  });

  window.addEventListener('offline', () => {
    document.body.classList.add('is-offline');
    toast('网络已断开，离线急救卡仍可打开');
    announce('网络已断开，已缓存内容与离线急救卡仍可查看');
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* 离线能力不可用时静默降级 */ });
    });
  }

  /* ================= 关怀模式与无障碍 ================= */

  function careOn() {
    const v = Store.get(CARE_KEY, false);
    return v === true || v === '1';
  }

  function announce(msg) {
    const live = $('#srLive');
    if (!live) return;
    live.textContent = '';
    setTimeout(() => { live.textContent = msg; }, 60);
  }

  function syncCareUI() {
    const on = document.body.classList.contains('care-mode');
    $$('[data-care-switch]').forEach((el) => {
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    const t = $('#careToggle');
    if (t) {
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function applyCare(on) {
    document.body.classList.toggle('care-mode', !!on);
    syncCareUI();
  }

  function setCare(on) {
    Store.set(CARE_KEY, on);
    applyCare(on);
    toast(on ? '关怀模式已开启：更大字号、更高对比' : '已关闭关怀模式');
    announce(on ? '关怀模式已开启，页面字号与按钮已放大' : '关怀模式已关闭');
  }

  let sosReturnFocus = null;

  function openSosConfirm() {
    const layer = $('#sosConfirmLayer');
    if (layer.classList.contains('is-open')) return;
    sosReturnFocus = document.activeElement;
    layer.innerHTML = `
      <div class="sc-mask" data-action="sos-confirm-no"></div>
      <div class="sc-panel" role="alertdialog" aria-modal="true" aria-labelledby="scTitle" aria-describedby="scDesc">
        <div class="sc-icon">${icon('phone-call')}</div>
        <h2 id="scTitle">确认发起急救呼救？</h2>
        <p id="scDesc">将呼叫 120、通知紧急联系人，并共享实时位置与健康档案。当前为演示环境，不会真实拨号。</p>
        <button class="btn btn-primary" data-action="sos-confirm-yes">${icon('phone-call')}立即呼救</button>
        <button class="btn btn-ghost" data-action="sos-confirm-no">取消</button>
        <p class="sc-hint">按 Esc 可关闭 · 已支持键盘与读屏操作</p>
      </div>`;
    layer.classList.add('is-open');
    announce('已打开呼救确认框。按回车立即呼救，按 Esc 取消。');
    setTimeout(() => { const yes = $('.sc-panel .btn-primary'); if (yes) yes.focus(); }, 60);
  }

  function closeSosConfirm(restoreFocus) {
    const layer = $('#sosConfirmLayer');
    if (!layer) return;
    layer.classList.remove('is-open');
    layer.innerHTML = '';
    if (restoreFocus && sosReturnFocus && sosReturnFocus.focus) sosReturnFocus.focus();
  }

  function openSosHelp() {
    openPage('无障碍呼救', `
      <div class="note" style="padding-top:14px">为无法长按、使用键盘或读屏的用户提供等价的呼救方式，所有入口最终都会进入同一套倒计时与调度流程。</div>
      <div class="list-card">
        <div class="list-row"><span class="list-ic li-red">${icon('phone-call')}</span><span class="list-main"><b>单击呼救</b><span>首页「无法长按？点此呼救」按钮，单击后确认即可</span></span></div>
        <div class="list-row"><span class="list-ic li-blue">${icon('mic')}</span><span class="list-main"><b>键盘操作</b><span>聚焦急救按钮后按 Enter 或空格，Esc 随时取消</span></span></div>
        <div class="list-row"><span class="list-ic li-teal">${icon('users')}</span><span class="list-main"><b>读屏播报</b><span>倒计时、派车、到达等关键状态会主动语音播报</span></span></div>
        <div class="list-row"><span class="list-ic li-amber">${icon('heart')}</span><span class="list-main"><b>关怀模式</b><span>更大字号、更高对比、更大点击区域，适合老人使用</span></span></div>
      </div>
      <div class="page-cta"><button class="btn btn-primary" data-action="sos-accessible">${icon('phone-call')}立即呼救</button></div>
    `);
    announce('无障碍呼救说明页已打开');
  }

  const allVehicles = () => Object.values(VEHICLES).reduce((a, b) => a.concat(b), []);
  const findVehicle = (id) => allVehicles().find(v => v.id === id);
  const fleetOf = () => VEHICLES[state.scenario] || [];
  const vehicleStatus = (v) => VEHICLE_STATUS[v.status] || VEHICLE_STATUS.patrol;
  const batteryColor = (b) => b > 60 ? '#12B76A' : b > 40 ? '#F79009' : '#F04438';
  const homeVehicle = () => fleetOf().find(v => v.status !== 'charging') || fleetOf()[0];

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ================= 首页 ================= */
  function renderHome() {
    const sc = s();
    const fv = homeVehicle();
    const html = `
      <div class="home-hero">
        <div class="home-top">
          <div class="loc">
            ${icon('pin')}
            <div><b>${sc.place}</b><span>${sc.sub}</span></div>
          </div>
          <div class="home-tools">
            <button class="ic-btn care-ic ${careOn() ? 'is-on' : ''}" id="careToggle" data-action="care-toggle" aria-pressed="${careOn()}" aria-label="关怀模式" title="关怀模式">${icon('users')}</button>
            <button class="ic-btn" data-action="bell">${icon('bell')}</button>
          </div>
        </div>
        <div class="hero-status"><i></i>守护中 · 已接入${sc.place}急救网络</div>

        <div class="sos-wrap">
          <div class="sos-radar"><span></span><span></span><span></span></div>
          <div class="sos-progress"></div>
          <button class="sos-btn" aria-label="急救呼救，长按 2 秒；键盘用户按回车打开确认" aria-describedby="sosHint">
            <b>急救</b>
            <span class="sos-sub">长按 2 秒</span>
            <span class="sos-line"></span>
            <span class="sos-tip">自动定位 · 通知家人</span>
          </button>
          <button class="audio-sos" data-action="audio-sos">
            <span class="ic-btn">${icon('mic')}</span>语音呼救
          </button>
        </div>
        <div class="sos-caption" id="sosHint">松手取消 · 误触不会触发 · 键盘可按回车</div>
        <button class="sos-alt" data-action="sos-accessible">${icon('phone-call')}无法长按？点此呼救</button>

        <div class="hero-actions">
          <button class="hero-act is-primary" data-action="call" data-target="120">${icon('phone-call')}120 急救</button>
          <button class="hero-act" data-action="call" data-target="doctor">${icon('user')}${sc.doctor}</button>
          <button class="hero-act" data-action="contacts">${icon('users')}紧急联系人</button>
        </div>
      </div>

      <div class="home-body">
        <button class="care-banner" data-action="care-toggle" aria-hidden="true">
          ${icon('users')}
          <span><b>关怀模式已开启</b><span>更大字号 · 更高对比 · 点此关闭</span></span>
        </button>
        <div class="offline-tip">${icon('wifi-off')}当前离线 · 已缓存内容与急救卡仍可查看</div>
        <div class="stat-row">
          <div class="stat"><b>${sc.aedDist}</b><span>最近 AED</span></div>
          <div class="stat"><b class="green">${sc.volCount}<em>人</em></b><span>志愿者在线</span></div>
          <div class="stat"><b>${sc.resp}</b><span>平均响应</span></div>
        </div>

        <div class="section-head"><h3>快捷守护</h3><span class="link">全部功能 ${icon('chevron-right')}</span></div>
        <div class="quick-grid">
          <button class="quick-item q-red" data-action="go-map"><i>${icon('map')}</i>急救地图</button>
          <button class="quick-item q-blue" data-action="assistant"><i>${icon('message')}</i>AI 助手</button>
          <button class="quick-item q-teal" data-action="volunteer"><i>${icon('award')}</i>志愿者</button>
          <button class="quick-item q-amber" data-action="health"><i>${icon('heart')}</i>健康档案</button>
        </div>

        <div class="card guardian">
          <div class="avatars">
            <span class="avatar av-1">张</span><span class="avatar av-2">王</span>
            <span class="avatar av-3">刘</span><span class="avatar av-4 av-more">+${sc.volCount - 3}</span>
          </div>
          <div class="guardian__txt">
            <b>${sc.volCount} 位邻里守护者在线</b>
            <span>村医、持证急救员与志愿者已就位</span>
          </div>
          <button class="guardian__btn" data-action="contacts">查看</button>
        </div>

        <div class="section-head"><h3>智能守护设备</h3><span class="link">异常心率自动报警</span></div>
        <div class="device-card" data-action="device" role="button" tabindex="0">
          <div class="device-ic">${icon('watch')}</div>
          <div class="device-main">
            <div class="device-name">${device.name} <span class="dev-online"><i></i>已连接</span></div>
            <div class="device-sub">实时心率 <b data-live-hr>${device.hr}</b> 次/分 · 电量 ${device.battery}%</div>
          </div>
          <div class="device-ecg"><svg viewBox="0 0 54 24"><path d="M0 12h10l3-7 3 14 3-11 3 6h8l2-8 3 15 2-9 2 2h15"/></svg></div>
          <span class="chev">${icon('chevron-right')}</span>
        </div>

        <div class="section-head"><h3>智能急救车</h3><button class="link" data-action="go-fleet">车队调度 ${icon('chevron-right')}</button></div>
        <button class="fleet-home" data-action="go-fleet">
          <div class="fleet-home__ic">${icon('truck')}</div>
          <div class="fleet-home__main">
            <b data-home-veh-name>${fv.name} · 车载 AED 已就位</b>
            <span data-home-veh-sub>${vehicleStatus(fv).label} · ${fv.zone} · ${fv.eta} 分钟可达</span>
          </div>
          <span class="fleet-mini-bat ${fv.battery <= 40 ? 'low' : ''}" data-home-veh-bat>${fv.battery}%</span>
          <span class="chev">${icon('chevron-right')}</span>
        </button>

        <div class="section-head"><h3>今日必学</h3><button class="link" data-action="go-learn">更多 ${icon('chevron-right')}</button></div>
        <div class="course-scroll">
          ${COURSES.slice(0, 3).map(c => `
            <button class="mini-course ${c.palette}" data-action="course" data-id="${c.id}">
              <span class="mc-tag">${c.tag}</span>
              <b>${c.title}</b>
              <span>${c.time} · ${c.steps.length} 个步骤</span>
            </button>`).join('')}
        </div>

        <div class="card tip-strip">
          <i>${icon('clock')}</i>
          <div><b>黄金 4 分钟</b><span>心脏骤停后 4 分钟内开始心肺复苏，生存率可提升至 50% 以上。</span></div>
        </div>

        <button class="legal-strip" data-action="legal-page">
          ${icon('shield')}
          <span><b>平台非医疗机构</b> · 仅提供信息与调度服务，紧急情况请优先拨打 120 · 查看法律声明</span>
          ${icon('chevron-right')}
        </button>
      </div>`;
    $('#view-home').innerHTML = html;
  }

  /* ================= 地图 ================= */
  function mapBase(full) {
    const H = full ? 760 : 360;
    const y1 = Math.round(H * 0.28), y2 = Math.round(H * 0.47), y3 = Math.round(H * 0.66), y4 = Math.round(H * 0.84);
    return `
    <svg class="basemap" viewBox="0 0 390 ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="${H}" fill="#EDF1EC"/>
      <path d="M0 ${Math.round(H * 0.6)} Q90 ${Math.round(H * 0.52)} 180 ${Math.round(H * 0.64)} T390 ${Math.round(H * 0.58)} L390 ${H} L0 ${H}Z" fill="#DFEBDE"/>
      <path d="M0 ${Math.round(H * 0.13)} C80 ${Math.round(H * 0.09)} 140 ${Math.round(H * 0.22)} 210 ${Math.round(H * 0.19)} S330 ${Math.round(H * 0.06)} 390 ${Math.round(H * 0.12)} L390 0 L0 0Z" fill="#DCE9F2"/>
      <g fill="#F7F8F5">
        <rect x="20" y="${y1 - 58}" width="80" height="42" rx="7"/>
        <rect x="140" y="${y1 - 66}" width="95" height="50" rx="7"/>
        <rect x="286" y="${y1 - 52}" width="82" height="38" rx="7"/>
        <rect x="24" y="${y2 - 54}" width="72" height="40" rx="7"/>
        <rect x="142" y="${y2 - 60}" width="100" height="46" rx="7"/>
        <rect x="284" y="${y2 - 58}" width="86" height="44" rx="7"/>
        <rect x="30" y="${y3 - 44}" width="68" height="34" rx="7"/>
        <rect x="146" y="${y3 - 52}" width="94" height="42" rx="7"/>
        <rect x="286" y="${y3 - 46}" width="78" height="36" rx="7"/>
      </g>
      <g fill="none" stroke-linecap="round">
        <g stroke="#DDE3DC" stroke-width="22">
          <path d="M0 ${y1} H390"/><path d="M0 ${y2} H390"/><path d="M0 ${y3} H390"/><path d="M0 ${y4} H390"/>
          <path d="M118 0 V${H}"/><path d="M268 0 V${H}"/>
        </g>
        <g stroke="#FFFFFF" stroke-width="16">
          <path d="M0 ${y1} H390"/><path d="M0 ${y2} H390"/><path d="M0 ${y3} H390"/><path d="M0 ${y4} H390"/>
          <path d="M118 0 V${H}"/><path d="M268 0 V${H}"/>
        </g>
        <g stroke="#E7EBE6" stroke-width="1.6" stroke-dasharray="9 12">
          <path d="M0 ${y1} H390"/><path d="M0 ${y2} H390"/><path d="M0 ${y3} H390"/><path d="M0 ${y4} H390"/>
          <path d="M118 0 V${H}"/><path d="M268 0 V${H}"/>
        </g>
      </g>
      <g fill="#B9C3B8" font-size="8" font-family="PingFang SC, sans-serif">
        <text x="12" y="${y1 - 10}">学府路</text>
        <text x="150" y="${y2 - 10}">健康街</text>
        <text x="8" y="${y3 - 10}">同心巷</text>
        <text x="132" y="${y1 + 74}" transform="rotate(-90 132 ${y1 + 74})">邻里路</text>
      </g>
    </svg>`;
  }

  const PINS = [
    { type: 'clinic', x: 27, y: 36 },
    { type: 'aed', x: 69, y: 29 },
    { type: 'vol', x: 41, y: 55 },
    { type: 'me', x: 57, y: 47 }
  ];

  function pinMarkup(p, sc) {
    if (p.type === 'me') {
      return `<div class="mpin mpin--me" style="left:${p.x}%;top:${p.y}%">
        <div class="mpin__dot">${icon('navigation')}</div><div class="mpin__label">我的位置</div></div>`;
    }
    const cfg = {
      clinic: { cls: 'clinic', ic: 'heart', label: sc.clinic.substring(0, 6) },
      aed: { cls: 'aed', ic: 'zap', label: 'AED · ' + sc.aedDist },
      vol: { cls: 'vol', ic: 'user', label: sc.vol + ' · 在线' }
    }[p.type];
    return `<div class="mpin mpin--${cfg.cls}" data-type="${p.type}" style="left:${p.x}%;top:${p.y}%">
      <div class="mpin__dot">${icon(cfg.ic)}</div><div class="mpin__label">${cfg.label}</div></div>`;
  }

  function renderMap() {
    const sc = s();
    const filter = state.mapFilter;
    const filtered = sc.resources.filter(r => filter === 'all' || r.type === filter);
    const html = `
      <div class="map-view">
        ${mapBase(false)}
        <div class="map-top">
          <div class="map-title-row">
            <div><h2>守护地图</h2><p>${sc.place} · 实时救援资源</p></div>
            <button class="ic-btn" data-action="refresh-map">${icon('refresh')}</button>
          </div>
          <div class="map-filters">
            <button class="chip ${filter === 'all' ? 'is-active' : ''}" data-action="map-filter" data-filter="all">全部</button>
            <button class="chip ${filter === 'aed' ? 'is-active' : ''}" data-action="map-filter" data-filter="aed">AED</button>
            <button class="chip ${filter === 'vol' ? 'is-active' : ''}" data-action="map-filter" data-filter="vol">志愿者</button>
            <button class="chip ${filter === 'clinic' ? 'is-active' : ''}" data-action="map-filter" data-filter="clinic">卫生室</button>
          </div>
        </div>
        ${PINS.map(p => pinMarkup(p, sc)).join('')}
        <button class="map-locate" data-action="locate" aria-label="定位">${icon('navigation')}</button>
        <div class="map-bottom">
          ${filtered.map(r => {
            const cls = r.type === 'aed' ? 'aed' : r.type === 'vol' ? 'vol' : 'clinic';
            const ic = r.type === 'aed' ? 'zap' : r.type === 'vol' ? 'user' : 'heart';
            const aed = r.type === 'aed' ? aedView(aedOf(r.id)) : null;
            return `<div class="res-card ${r.type === 'aed' ? 'is-link' : ''}" ${r.type === 'aed' ? `data-action="aed" data-id="${r.id}" role="button" tabindex="0"` : ''}>
              <div class="res-top">
                <div class="res-ic ${cls}">${icon(ic)}</div>
                <div class="res-name"><b>${r.name}</b><span>${r.meta}${aed ? ' · 设备' + aed.label : ''}</span></div>
                ${r.type === 'aed' ? `<span class="aed-mini ${aed.cls}">${aed.label}</span>` : `<button class="res-call" data-action="call" data-target="${r.type === 'vol' ? 'vol' : 'doctor'}">${icon('phone')}</button>`}
              </div>
              <div class="res-meta">
                <span>${icon('pin')}${r.dist}</span>
                <span>${icon('clock')}${r.time}</span>
                <button class="go" data-action="navigate" data-name="${r.name}">${icon('navigation')}导航</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    $('#view-map').innerHTML = html;
  }

  /* ================= 智能急救车 ================= */
  function renderFleet() {
    const sc = s();
    const list = fleetOf();
    const online = list.filter(v => v.status !== 'charging').length;
    const charging = list.filter(v => v.status === 'charging').length;
    const withAed = list.filter(v => v.supplies.aed > 0).length;

    const html = `
      <div class="view-pad fleet-page">
        <div class="fleet-head">
          <h2>智能急救车</h2>
          <p>${sc.place} · 像快递车一样 24 小时巡逻待命</p>
        </div>

        <div class="fleet-sum">
          <div><b>${online}<em>辆</em></b><span>在线巡逻</span></div>
          <div><b>${charging}<em>辆</em></b><span>补能中</span></div>
          <div><b class="green">${withAed}<em>台</em></b><span>车载 AED</span></div>
        </div>

        <div class="fleet-map">
          ${mapBase(false)}
          <div class="fleet-map-tag"><i></i>执勤范围 3.2 km² · 实时调度</div>
          <div class="fleet-zone" style="left:54%;top:50%;width:212px;height:212px"></div>
          <div class="mpin mpin--chg" style="left:10%;top:78%">
            <div class="mpin__dot">${icon('zap')}</div><div class="mpin__label">自动充电站</div>
          </div>
          ${list.map(v => `
            <div class="mpin mpin--truck ${v.status === 'charging' ? 'is-charging' : ''}" style="left:${v.pos.x}%;top:${v.pos.y}%">
              <div class="mpin__dot">${icon('truck')}</div>
              <div class="mpin__label">${v.name} · ${vehicleStatus(v).label}</div>
            </div>`).join('')}
        </div>

        <div class="section-head"><h3>车队状态</h3><span class="link">电量 40% 自动返航</span></div>
        <div class="veh-list">
          ${list.map(v => `
            <button class="veh-card" data-action="vehicle" data-id="${v.id}">
              <div class="veh-ic">${icon('truck')}</div>
              <div class="veh-main">
                <div class="veh-name">${v.name} <span class="veh-stat ${vehicleStatus(v).cls}" data-veh-status="${v.id}">${vehicleStatus(v).label}</span></div>
                <div class="veh-sub">${v.zone} · ${v.eta} 分钟可达</div>
                <div class="veh-gear">车载 AED · 氧气袋 · 止血包 · 折叠担架</div>
              </div>
              <div class="veh-bat ${v.battery <= 40 ? 'low' : ''}" style="--p:${v.battery};--c:${batteryColor(v.battery)}">
                <b data-veh-bat="${v.id}">${v.battery}%</b>
              </div>
            </button>`).join('')}
        </div>

        <div class="card fleet-rule">
          <i>${icon('zap')}</i>
          <div>
            <b>自动补能 · 自动出警</b>
            <span>电量低于 40% 时自动返回充电站补能，保障随时可用；执勤范围内出现呼救，车辆 3 秒内启动，车外语音播报警报并自动规划最快路线赶往现场。</span>
          </div>
        </div>
        <div class="note">演示提示：点击任意车辆可查看车载物资、模拟派车与低电返航；发起呼救后，系统会自动派出待命车辆。</div>
      </div>`;
    $('#view-fleet').innerHTML = html;
  }

  function chargeBlock(v) {
    const mins = Math.max(1, Math.round((100 - v.battery) * 0.6));
    return `
      <div class="veh-charge">
        <div class="veh-charge-top"><b>充电站补能中</b><span>预计 ${mins} 分钟充满</span></div>
        <div class="veh-charge-bar"><i data-veh-charge="${v.id}" style="width:${v.battery}%"></i></div>
        <div class="note" style="padding:8px 0 0">电量低于 40% 时车辆自动返回最近充电站，充满后自动回到执勤范围继续巡逻。</div>
      </div>`;
  }

  function openVehicle(id) {
    const v = findVehicle(id);
    if (!v) return;
    const st = vehicleStatus(v);
    const charging = v.status === 'charging';
    const total = SUPPLY_ITEMS.reduce((n, it) => n + (v.supplies[it[0]] || 0), 0);
    const body = `
      <div class="veh-hero">
        <div class="veh-hero-top">
          <div><div class="veh-brand">SMART AMBULANCE · EV</div><h2>${v.name}</h2><p>${v.model}</p></div>
          <span class="veh-hero-badge ${st.cls}" data-veh-hero-status="${v.id}">${st.label}</span>
        </div>
        <div class="veh-hero-main">
          <div class="veh-ring" data-veh-ring="${v.id}" style="--p:${v.battery};--c:${batteryColor(v.battery)}">
            <div><b data-veh-bigbat="${v.id}">${v.battery}<em>%</em></b><span>剩余电量</span></div>
          </div>
          <div class="veh-facts">
            <div class="veh-fact"><b data-veh-range="${v.id}">${charging ? '补能中' : v.range + ' km'}</b><span>续航里程</span></div>
            <div class="veh-fact"><b>${v.speed}</b><span>巡逻速度</span></div>
            <div class="veh-fact"><b>${v.eta} 分钟</b><span>平均响应</span></div>
          </div>
        </div>
        <div class="veh-hero-note">${icon('navigation')}${v.zone}</div>
      </div>

      <div class="section-head"><h3>车载急救物资</h3><span class="link">共 ${total} 件</span></div>
      <div class="supply-grid">
        ${SUPPLY_ITEMS.map(it => `
          <div class="supply"><i>${icon(it[2])}</i><b>${it[1]}</b><span>× ${v.supplies[it[0]] || 0}</span></div>`).join('')}
      </div>

      <div class="section-head"><h3>自动运行机制</h3><span class="link">已开启</span></div>
      <div class="list-card">
        <div class="list-row">
          <span class="list-ic li-violet">${icon('zap')}</span>
          <span class="list-main"><b>低电量自动返航</b><span>电量 ≤ 40% 立即前往最近充电站</span></span>
          <span style="font-size:9.5px;color:#7C5CFC;font-weight:600">自动</span>
        </div>
        <div class="list-row">
          <span class="list-ic li-red">${icon('bell')}</span>
          <span class="list-main"><b>接警自动出警</b><span>范围内呼救触发，3 秒内启动赶赴现场</span></span>
          <span style="font-size:9.5px;color:#F04438;font-weight:600">自动</span>
        </div>
        <div class="list-row">
          <span class="list-ic li-amber">${icon('volume')}</span>
          <span class="list-main"><b>车外语音避让</b><span>“急救车辆已启动，请前方车辆行人避让”</span></span>
          <span style="font-size:9.5px;color:#F79009;font-weight:600">自动</span>
        </div>
        <div class="list-row">
          <span class="list-ic li-teal">${icon('shield')}</span>
          <span class="list-main"><b>到场自动解锁</b><span>抵达后舱门自动开启，语音指引取用物资</span></span>
          <span style="font-size:9.5px;color:#0BA5A4;font-weight:600">自动</span>
        </div>
      </div>

      ${charging ? chargeBlock(v) : ''}

      <div class="page-cta">
        <button class="btn btn-primary" data-action="veh-dispatch" data-id="${v.id}">${icon('truck')}模拟派车 · 赶赴呼救点</button>
        <button class="btn btn-ghost" style="margin-top:8px" data-action="veh-low" data-id="${v.id}">
          ${charging ? icon('check') + '模拟充满电' : icon('zap') + '模拟低电量返航'}
        </button>
      </div>`;
    openPage('车辆详情', body);
  }

  /* ================= 学习 ================= */
  function renderLearn() {
    const cats = [
      ['all', '全部'], ['cpr', '心肺复苏'], ['choke', '气道异物'], ['trauma', '创伤止血'], ['accident', '意外伤害']
    ];
    const list = COURSES.filter(c => state.learnCat === 'all' || c.cat === state.learnCat);
    const done = COURSES.filter(c => c.progress >= 100).length;
    const html = `
      <div class="view-pad">
        <div class="learn-head">
          <h2>急救学院</h2>
          <p>人人学急救，急救为人人</p>
        </div>

        <div class="learn-progress">
          <div class="lp-top"><div><b>${done}<em>/ ${COURSES.length} 课</em></b><span style="margin-top:2px;display:block">本月已完成</span></div><span>累计 42 分钟</span></div>
          <div class="lp-bar"><i style="width:${Math.round(done / COURSES.length * 100)}%"></i></div>
          <div class="lp-sub"><span>连续学习 5 天</span><span>再学 2 课解锁「急救达人」</span></div>
        </div>

        <div class="learn-chips">
          ${cats.map(([k, label]) => `<button class="chip ${state.learnCat === k ? 'is-active' : ''}" data-action="learn-cat" data-cat="${k}">${label}</button>`).join('')}
        </div>

        <div class="section-head" style="margin-top:18px"><h3>精选课程</h3><span class="link">共 ${list.length} 节</span></div>
        ${list.map(c => `
          <button class="course-card" data-action="course" data-id="${c.id}" style="width:100%;text-align:left">
            <div class="course-thumb ${c.palette}">${icon(c.icon)}</div>
            <div class="course-info">
              <div class="c-tagline"><span class="c-tag ${c.tag === '实用' ? 'cool' : ''}">${c.tag}</span><span style="font-size:9px;color:#A8AEBA">${c.time}</span></div>
              <b>${c.title}</b>
              <span>${c.steps.length} 个步骤 · ${c.progress >= 100 ? '已掌握' : c.progress > 0 ? '学习中 ' + c.progress + '%' : '未开始'}</span>
              <div class="course-progress"><i style="width:${c.progress}%"></i></div>
            </div>
            <span class="course-go">${icon('chevron-right')}</span>
          </button>`).join('')}

        <div class="learn-banner">
          <i>${icon('award')}</i>
          <div><b>学完可申请「急救志愿者」认证</b><span>完成 6 节课程并通过考核，即可加入${s().place}守护网络。</span></div>
        </div>
      </div>`;
    $('#view-learn').innerHTML = html;
  }

  /* ================= 我的 ================= */
  function renderProfile() {
    const sc = s();
    const html = `
      <div class="profile-top">
        <div class="profile-row">
          <div class="profile-avatar">陈</div>
          <div class="profile-name">
            <b>陈小满</b>
            <div class="badges">
              <span class="badge">${icon('award')}红十字急救员</span>
              <span class="badge">${sc.label}志愿者</span>
            </div>
          </div>
          <button class="ic-btn" data-action="edit-profile">${icon('edit')}</button>
        </div>
        <div class="profile-stats">
          <div><b>128</b><span>守护天数</span></div>
          <div><b>42<em style="font-size:9px;font-style:normal;color:rgba(255,255,255,.45)">分钟</em></b><span>学习时长</span></div>
          <div><b>380</b><span>公益积分</span></div>
        </div>
      </div>

      <div class="profile-body">
        <div class="section-head" style="margin-top:4px"><h3>我的守护</h3></div>
        <div class="list-card">
          <button class="list-row" data-action="contacts" style="width:100%;text-align:left">
            <span class="list-ic li-red">${icon('users')}</span>
            <span class="list-main"><b>紧急联系人</b><span>${state.contacts.length} 位 · 呼救时自动通知</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="volunteer" style="width:100%;text-align:left">
            <span class="list-ic li-blue">${icon('award')}</span>
            <span class="list-main"><b>志愿者中心</b><span>${volState.duty ? '值守中' : '未值守'} · 累计 ${volState.hours.toFixed(1)} 小时</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="health" style="width:100%;text-align:left">
            <span class="list-ic li-amber">${icon('heart')}</span>
            <span class="list-main"><b>健康档案</b><span>${esc(loadHealth().blood)} · ${esc(loadHealth().allergy)}</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="device" style="width:100%;text-align:left">
            <span class="list-ic li-teal">${icon('watch')}</span>
            <span class="list-main"><b>智能设备</b><span>${device.name} · 心率异常自动报警</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <div class="list-row">
            <span class="list-ic li-teal">${icon('download')}</span>
            <span class="list-main"><b>离线急救卡</b><span>无网络时可在锁屏查看</span></span>
            <button class="switch is-on" data-action="toggle-offline" aria-label="离线急救卡"></button>
          </div>
        </div>

        <div class="section-head"><h3>无障碍与关怀</h3><span class="link">适老化</span></div>
        <div class="list-card">
          <div class="list-row">
            <span class="list-ic li-teal">${icon('users')}</span>
            <span class="list-main"><b>关怀模式</b><span>更大字号 · 更高对比 · 更大按钮</span></span>
            <button class="switch ${careOn() ? 'is-on' : ''}" data-action="care-toggle" data-care-switch role="switch" aria-checked="${careOn()}" aria-label="关怀模式"></button>
          </div>
          <button class="list-row" data-action="sos-help" style="width:100%;text-align:left">
            <span class="list-ic li-red">${icon('phone-call')}</span>
            <span class="list-main"><b>无障碍呼救</b><span>单击 / 键盘 / 读屏均可发起呼救</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
        </div>

        <div class="section-head"><h3>使用场景</h3><span class="link">当前：${sc.label}</span></div>
        <div class="card" style="padding:14px">
          <div class="scene-seg">
            ${Object.values(SCENARIOS).map(x => `
              <button class="${state.scenario === x.key ? 'is-active' : ''}" data-action="scene" data-key="${x.key}">
                ${icon(x.icon)}${x.label}
              </button>`).join('')}
          </div>
          <div style="font-size:9.5px;color:#A8AEBA;line-height:1.6;margin-top:10px;padding:0 2px">
            切换后，呼救将自动匹配${sc.label === s().label ? '当地' : '对应场景'}的村医、志愿者与 AED 资源。
          </div>
        </div>

        <div class="section-head"><h3>平台与合规</h3><span class="link">公益 · 透明 · 可追溯</span></div>
        <div class="list-card">
          <button class="list-row" data-action="admin" style="width:100%;text-align:left">
            <span class="list-ic li-blue">${icon('shield')}</span>
            <span class="list-main"><b>管理后台（演示）</b><span>调度总览 · 辖区权限 · 车辆物资 · 合规配置</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="jurisdiction" style="width:100%;text-align:left">
            <span class="list-ic li-teal">${icon('map')}</span>
            <span class="list-main"><b>辖区划分与权限</b><span>四级辖区 · 数据隔离 · 角色最小权限</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="legal-page" style="width:100%;text-align:left">
            <span class="list-ic li-red">${icon('shield')}</span>
            <span class="list-main"><b>法律声明与免责协议</b><span>平台非医疗机构 · 好人法 · 个人信息保护</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
        </div>

        <div class="section-head"><h3>更多设置</h3></div>
        <div class="list-card">
          <div class="list-row">
            <span class="list-ic li-blue">${icon('bell')}</span>
            <span class="list-main"><b>守护提醒</b><span>每日签到与学习提醒</span></span>
            <button class="switch is-on" data-action="toggle-notify" aria-label="守护提醒"></button>
          </div>
          <button class="list-row" data-action="toast" data-msg="已开启位置共享：呼救时自动发送给救援人员" style="width:100%;text-align:left">
            <span class="list-ic li-gray">${icon('pin')}</span>
            <span class="list-main"><b>位置与隐私</b><span>仅呼救时共享精准位置</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="sync-now" style="width:100%;text-align:left">
            <span class="list-ic li-teal">${icon('refresh')}</span>
            <span class="list-main"><b>数据同步</b><span>${outboxPending() ? '本机待同步 ' + outboxPending() + ' 条 · 点此立即同步' : '所有记录已同步'}</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="install-app" style="width:100%;text-align:left">
            <span class="list-ic li-blue">${icon('download')}</span>
            <span class="list-main"><b>添加到主屏幕</b><span>离线也能打开，像 App 一样使用</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
          <button class="list-row" data-action="toast" data-msg="救在身边 v1.0 · 公益赛道演示版" style="width:100%;text-align:left">
            <span class="list-ic li-violet">${icon('info')}</span>
            <span class="list-main"><b>关于我们</b><span>让每一次呼救，都有人回应</span></span>
            <span class="chev">${icon('chevron-right')}</span>
          </button>
        </div>

        <div class="profile-foot">救在身边 · LifeNear<br/>乡村 / 社区 / 校园 智能急救互助平台</div>
      </div>`;
    $('#view-profile').innerHTML = html;
  }

  /* ================= 标签切换 ================= */
  function setTheme(tab, scrollTop) {
    const isDark = (tab === 'home' && scrollTop < 380) || (tab === 'profile' && scrollTop < 170);
    $('#phone').dataset.theme = isDark ? 'dark' : 'light';
  }

  function switchTab(tab) {
    state.tab = tab;
    $$('.view').forEach(v => v.classList.toggle('is-active', v.dataset.view === tab));
    $$('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.tab === tab));
    if (tab === 'home') renderHome();
    if (tab === 'map') renderMap();
    if (tab === 'fleet') renderFleet();
    if (tab === 'learn') renderLearn();
    if (tab === 'profile') renderProfile();
    const view = $('[data-view="' + tab + '"]');
    view.scrollTop = 0;
    setTheme(tab, 0);
  }

  /* ================= 子页面 ================= */
  let pageTimer = null;
  function openPage(title, body, right) {
    const layer = $('#pageLayer');
    clearTimeout(pageTimer);
    layer.innerHTML = `<div class="page" id="subPage">
      <div class="page-head">
        <button class="ic-btn" data-action="close-page" aria-label="返回">${icon('chevron-left')}</button>
        <h3>${title}</h3>
        ${right ? '<span class="head-right">' + right + '</span>' : ''}
      </div>
      <div class="page-body">${body}</div>
    </div>`;
    requestAnimationFrame(() => $('#subPage').classList.add('is-open'));
  }

  function closePage() {
    const p = $('#subPage');
    if (!p) return;
    p.classList.remove('is-open');
    pageTimer = setTimeout(() => { $('#pageLayer').innerHTML = ''; }, 340);
  }

  function openCourse(id) {
    const c = COURSES.find(x => x.id === id);
    if (!c) return;
    const body = `
      <div class="course-hero ${c.palette}">
        <span class="ch-tag">${c.tag} · ${c.cat === 'accident' ? '意外伤害' : c.cat === 'trauma' ? '创伤止血' : c.cat === 'choke' ? '气道异物' : '心肺复苏'}</span>
        <h2>${c.title}</h2>
        <p>${c.desc}</p>
        <div class="ch-meta">
          <span>${icon('clock')}${c.time}</span>
          <span>${icon('book')}${c.steps.length} 个步骤</span>
          <span>${icon('award')}学完 +10 积分</span>
        </div>
      </div>

      <div class="steps-card">
        ${c.steps.map((st, i) => `
          <div class="step-row">
            <div class="step-num">${String(i + 1).padStart(2, '0')}</div>
            <div class="step-txt">
              <b>${st.t}</b>
              <p>${st.d}</p>
              ${st.tip ? `<span class="step-tip">${icon('zap')}${st.tip}</span>` : ''}
            </div>
          </div>`).join('')}
      </div>

      <div class="quiz-card" data-answered="" data-answer="${c.quiz.answer}" data-course="${c.id}">
        <h4>随堂小测 <span>1 题</span></h4>
        <div class="quiz-q">${c.quiz.q}</div>
        ${c.quiz.options.map((o, i) => `<button class="quiz-opt" data-action="quiz-answer" data-index="${i}"><i>${String.fromCharCode(65 + i)}</i>${o}</button>`).join('')}
        <div class="quiz-result">${c.quiz.exp}</div>
      </div>

      <div class="page-cta">
        ${c.id === 'cpr' ? `<button class="btn btn-ghost" data-action="start-metro" style="margin-bottom:8px">${icon('activity')}打开按压节拍器练习</button>` : ''}
        <button class="btn btn-primary" data-action="finish-course" data-id="${c.id}">${c.progress >= 100 ? '<svg viewBox="0 0 24 24"><use href="#i-check"/></svg>已掌握 · 重新学习' : '完成本课 · 领取积分'}</button>
      </div>`;
    openPage('课程详情', body);
  }

  function openContacts() {
    const rows = state.contacts.map(ct => `
      <div class="contact-card">
        <div class="contact-av ${ct.color}">${ct.name.charAt(0)}</div>
        <div class="contact-main"><b>${ct.name}<span style="font-size:9px;color:#A8AEBA;margin-left:6px">${ct.rel}</span></b><span>${ct.phone}</span></div>
        <button class="contact-call" data-action="call" data-target="contact" data-name="${ct.name}" data-phone="${ct.phone}">${icon('phone')}</button>
      </div>`).join('');
    openPage('紧急联系人', `
      <div class="note" style="padding-top:14px">呼救时将按顺序自动短信通知以下联系人，并同步你的实时位置。</div>
      ${rows}
      <div class="contact-card" style="border:1px dashed #E3E6EC;box-shadow:none;background:transparent" >
        <div class="contact-av" style="background:#F1F3F6;color:#9AA1AE">+</div>
        <div class="contact-main"><b style="color:#6B7280">添加紧急联系人</b><span>建议添加同村/同小区的亲友</span></div>
        <button class="contact-call" data-action="toast" data-msg="演示版：已进入添加联系人流程" style="background:#F3F4F7;color:#6B7280">${icon('plus')}</button>
      </div>
      <div class="note">紧急情况下，你也可以直接呼叫 ${s().doctor}（${s().doctorRole}）或 120 急救中心。</div>
    `);
  }

  const HEALTH_DEFAULT = { name: '陈小满', age: '21 岁', blood: 'O 型 Rh 阳性', allergy: '青霉素过敏', history: '无', meds: '无' };

  function loadHealth() {
    const saved = Store.get(HEALTH_KEY, null);
    return Object.assign({}, HEALTH_DEFAULT, saved && typeof saved === 'object' ? saved : {});
  }

  function openHealth() {
    const h = loadHealth();
    openPage('健康档案', `
      <div class="note" style="padding-top:14px">完善档案后，呼救时急救人员可第一时间了解你的关键健康信息。</div>
      <div class="form-card">
        <div class="form-row"><label>姓名</label><input data-field="name" value="${esc(h.name)}" /></div>
        <div class="form-row"><label>年龄</label><input data-field="age" value="${esc(h.age)}" /></div>
        <div class="form-row"><label>血型</label><input data-field="blood" value="${esc(h.blood)}" /></div>
        <div class="form-row"><label>过敏史</label><input data-field="allergy" value="${esc(h.allergy)}" /></div>
        <div class="form-row"><label>既往病史</label><input data-field="history" value="${esc(h.history)}" /></div>
        <div class="form-row"><label>常用药物</label><input data-field="meds" value="${esc(h.meds)}" /></div>
      </div>
      <div class="note">档案保存在本机浏览器，不上传服务器；呼救时经你授权后才同步给 120 与接诊医生。</div>
      <div class="page-cta"><button class="btn btn-primary" data-action="save-health">${icon('check')}保存健康档案</button></div>
    `);
  }

  function qrSvg() {
    let cells = '';
    for (let y = 0; y < 21; y++) {
      for (let x = 0; x < 21; x++) {
        let on;
        if ((x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)) {
          const ox = x > 13 ? 14 : 0, oy = y > 13 ? 14 : 0;
          const lx = x - ox, ly = y - oy;
          on = lx === 0 || ly === 0 || lx === 6 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
        } else {
          on = ((x * 3 + y * 5 + x * y) % 7) < 3;
        }
        if (on) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
      }
    }
    return '<svg viewBox="0 0 21 21" fill="#111">' + cells + '</svg>';
  }

  function openEmergencyCard() {
    const sc = s();
    const h = loadHealth();
    openPage('离线急救卡', `
      <div class="er-card">
        <div class="er-head"><i>${icon('shield')}</i><div><b>急救信息卡</b><span>无网络也可查看 · 建议添加到锁屏</span></div></div>
        <div class="er-body">
          <div class="er-info">
            <div class="er-name">${esc(h.name)}</div>
            <div class="er-sub">${esc(h.age)} · 男 · ${sc.place}</div>
            <div class="er-tags">
              <span class="er-tag">血型<b>${esc(h.blood)}</b></span>
              <span class="er-tag">过敏<b>${esc(h.allergy)}</b></span>
              <span class="er-tag">联系人<b>李秀兰</b></span>
            </div>
          </div>
          <div class="er-qr">${qrSvg()}</div>
        </div>
        <div class="er-foot">如遇紧急情况，请扫码或联系家属：李秀兰 138 **** 6621 · 陈刚 139 **** 0318</div>
      </div>
      <div class="note">急救卡与页面已缓存到本机，断网也可打开；数据来自本机健康档案，呼救时经授权同步给急救人员。</div>
      <div class="page-cta"><button class="btn btn-primary" data-action="download-card">${icon('download')}保存到手机 / 锁屏</button></div>
    `);
  }

  /* ================= 法律合规与辖区权限 ================= */

  const LEGAL_POINTS = [
    ['shield', '平台不是医疗机构', '仅提供急救信息撮合与智能调度，不提供诊断、处方等医疗服务。'],
    ['phone-call', '紧急情况优先 120', '平台调度为辅助手段，情况危急请第一时间拨打 120 急救中心。'],
    ['pin', '呼救即授权共享', '经你确认后，向救援力量共享实时位置与健康档案，可随时撤回。'],
    ['award', '好人法保护施救者', '《民法典》第 184 条：自愿实施紧急救助造成受助人损害，不承担民事责任。']
  ];

  const LEGAL_CLAUSES = [
    ['一、平台性质与范围', '「救在身边」是面向乡村、社区、校园的公益急救信息与调度平台，不属于医疗机构，不开展诊疗活动。平台提供的 AI 建议、课程内容仅供参考，不能替代执业医师的诊断与处置。院前医疗急救以 120 调度中心及现场专业医护人员为准。'],
    ['二、紧急情况处理', '遇到心脏骤停、严重创伤、气道梗阻等危急情况，请立即拨打 120，并在能力范围内实施急救。平台调度、急救车与志愿者到场时间受路况、网络、设备电量等客观因素影响，可能出现延迟。'],
    ['三、自愿施救与责任豁免', '依据《中华人民共和国民法典》第一百八十四条，因自愿实施紧急救助行为造成受助人损害的，救助人不承担民事责任。平台鼓励持证急救员在确保自身安全的前提下施救。'],
    ['四、AED 与急救设备', 'AED 应按照设备语音提示操作。车载 AED、急救物资由属地村委、社区或校方负责日常维护与效期管理；因设备维护不当造成的损害，由设备管理方依法承担相应责任。'],
    ['五、个人信息保护', '平台遵循最小必要原则收集位置、健康档案与紧急联系人信息，仅用于呼救调度与救援协同。你可以在「健康档案」「位置与隐私」中查看、更正或撤回授权。相关处理依据《中华人民共和国个人信息保护法》。'],
    ['六、未成年人使用', '未满 14 周岁的用户应在监护人同意与指导下使用本平台；紧急情况下，任何人均可代为发起呼救。'],
    ['七、责任边界与争议解决', '因不可抗力、网络中断、第三方服务故障等非平台原因造成的服务延迟或中断，平台在法律规定的范围内承担责任；因平台故意或重大过失造成的损害，依法承担相应责任。争议由运营主体所在地有管辖权的人民法院管辖。']
  ];

  function legalClausesHTML() {
    return LEGAL_CLAUSES.map(c => `<div class="legal-clause"><b>${c[0]}</b><p>${c[1]}</p></div>`).join('');
  }

  function hasAgreedLegal() {
    const rec = Store.get(LEGAL_KEY, null);
    return !!rec && rec.version === LEGAL_VERSION;
  }

  function showLegal(fromSos) {
    const layer = $('#legalLayer');
    layer.innerHTML = `
      <div class="legal-mask" data-action="legal-cancel"></div>
      <div class="legal-panel">
        <div class="legal-head">
          <i>${icon('shield')}</i>
          <div><b>法律声明与免责协议</b><span>使用急救服务前请完整阅读</span></div>
          <span class="legal-ver">v${LEGAL_VERSION}</span>
        </div>
        <div class="legal-body">
          <p class="legal-lead">${fromSos ? '发起呼救前，请先阅读并同意以下条款。' : '欢迎使用「救在身边」，请先了解平台的服务边界。'}</p>
          <div class="legal-points">
            ${LEGAL_POINTS.map(p => `
              <div class="legal-point">
                <i>${icon(p[0])}</i>
                <div><b>${p[1]}</b><span>${p[2]}</span></div>
              </div>`).join('')}
          </div>
          <div class="legal-full" id="legalFull">${legalClausesHTML()}</div>
          <button class="legal-more" data-action="legal-more">展开完整条款（共 7 条）</button>
          <p class="legal-mini">点击「同意并继续」即表示你已阅读并同意上述条款，并授权在呼救时共享必要信息。紧急情况请优先拨打 120。</p>
        </div>
        <div class="legal-actions">
          <button class="btn btn-primary" data-action="legal-agree">${icon('check')}同意并继续</button>
          <button class="btn btn-ghost" data-action="legal-cancel" style="margin-top:8px">暂不使用</button>
        </div>
      </div>`;
    layer.classList.add('is-open');
    announce('请阅读法律声明与免责协议，点击同意后继续使用急救服务');
  }

  function closeLegal() {
    const layer = $('#legalLayer');
    layer.classList.remove('is-open');
    setTimeout(() => { if (!layer.classList.contains('is-open')) layer.innerHTML = ''; }, 260);
  }

  function agreeLegal() {
    Store.set(LEGAL_KEY, { version: LEGAL_VERSION, ts: new Date().toISOString(), scope: ['location', 'health', 'contacts'] });
    if (window.JJ_API) window.JJ_API.enqueue('consent.accepted', { version: LEGAL_VERSION, ts: new Date().toISOString() });
    closeLegal();
    announce('已同意协议，可以发起呼救');
    toast('已同意《法律声明与免责协议》');
  }

  function openLegalPage() {
    openPage('法律声明', `
      <div class="legal-page-hero">
        <i>${icon('shield')}</i>
        <div><b>平台非医疗机构</b><span>信息与调度服务 · 不提供诊断处方</span></div>
      </div>
      <div class="note" style="padding-top:14px">本声明适用于「救在身边」App、智能急救车与管理后台。协议版本 v${LEGAL_VERSION}，更新日期 2026 年 12 月。</div>
      <div class="steps-card" style="padding:6px 16px">
        ${LEGAL_CLAUSES.map((c, i) => `
          <div class="step-row">
            <div class="step-num">${String(i + 1).padStart(2, '0')}</div>
            <div class="step-txt"><b>${c[0].replace(/^[一二三四五六七]、/, '')}</b><p>${c[1]}</p></div>
          </div>`).join('')}
      </div>
      <div class="legal-refs">
        <b>主要法律依据</b>
        <span>《中华人民共和国民法典》第 184 条</span>
        <span>《中华人民共和国基本医疗卫生与健康促进法》</span>
        <span>《中华人民共和国个人信息保护法》</span>
        <span>《院前医疗急救管理办法》</span>
      </div>
      <div class="note">如对条款有疑问，可通过「我的 - 关于我们」联系平台运营方；本页面内容不构成法律意见。</div>
      <div class="page-cta"><button class="btn btn-primary" data-action="legal-again">${icon('shield')}重新阅读首启协议</button></div>
    `);
  }

  function openJurisdiction() {
    const nodes = [
      { lv: 1, name: '平台总控（全国）', tag: '平台' },
      { lv: 2, name: '河北省 · 石家庄市', tag: '市' },
      { lv: 3, name: '正定县 · 正定镇', tag: '区县' },
      { lv: 4, name: '塔元庄村', tag: '村级' },
      { lv: 3, name: '裕华区 · 裕华路街道', tag: '区县' },
      { lv: 4, name: '阳光社区', tag: '社区' },
      { lv: 3, name: '新华区 · 学府路片区', tag: '区县' },
      { lv: 4, name: '河北经贸大学', tag: '校园' }
    ];
    const roles = [
      ['平台管理员', '全平台数据、法规配置、跨区调度与权限分配', 'li-red'],
      ['区域管理员', '本市/区县事件调度、车辆、志愿者审核、数据导出', 'li-blue'],
      ['机构管理员', '本村/社区/校园车辆物资、志愿者初审、公告', 'li-teal'],
      ['值班调度员', '接警派单、车辆调度、一键通话，无配置权限', 'li-amber']
    ];
    openPage('辖区与权限', `
      <div class="note" style="padding-top:14px">平台总控下按「市 → 区县 → 街道 → 村 / 社区 / 校园」四级划分辖区，当前示范城市为<b>河北石家庄</b>。数据按辖区隔离，上级只看下级汇总，平级之间互不可见，所有调度与导出操作留痕可审计。</div>

      <div class="section-head"><h3>辖区层级</h3><span class="link">演示数据</span></div>
      <div class="juris-tree">
        ${nodes.map(n => `<div class="juris-node lv${n.lv}"><span class="j-dot"></span>${n.name}<span class="j-tag">${n.tag}</span></div>`).join('')}
      </div>

      <div class="section-head"><h3>角色与权限</h3><span class="link">最小权限原则</span></div>
      <div class="role-grid">
        ${roles.map(r => `<div class="role-card"><b>${r[0]}</b><span>${r[1]}</span></div>`).join('')}
      </div>

      <div class="section-head"><h3>权限矩阵</h3><span class="link">✓ 可操作 · △ 只读 · — 无权限</span></div>
      <table class="perm-table">
        <thead><tr><th>权限项</th><th>平台</th><th>区域</th><th>机构</th><th>调度</th></tr></thead>
        <tbody>
          <tr><td>跨辖区数据</td><td class="yes">✓</td><td class="no">—</td><td class="no">—</td><td class="no">—</td></tr>
          <tr><td>本辖区事件</td><td class="yes">✓</td><td class="yes">✓</td><td class="yes">✓</td><td class="yes">✓</td></tr>
          <tr><td>派车 / 调度</td><td class="yes">✓</td><td class="yes">✓</td><td class="yes">✓</td><td class="yes">✓</td></tr>
          <tr><td>车辆与物资</td><td class="yes">✓</td><td class="yes">✓</td><td class="yes">✓</td><td class="half">△</td></tr>
          <tr><td>志愿者审核</td><td class="yes">✓</td><td class="yes">✓</td><td class="half">△</td><td class="no">—</td></tr>
          <tr><td>法规与协议配置</td><td class="yes">✓</td><td class="half">△</td><td class="no">—</td><td class="no">—</td></tr>
          <tr><td>数据导出 / 审计</td><td class="yes">✓</td><td class="yes">✓</td><td class="no">—</td><td class="no">—</td></tr>
        </tbody>
      </table>

      <div class="list-card" style="margin-top:14px">
        <div class="list-row"><span class="list-ic li-teal">${icon('pin')}</span><span class="list-main"><b>属地负责</b><span>村委 / 社区 / 校方负责本辖区设备维护与志愿者管理</span></span></div>
        <div class="list-row"><span class="list-ic li-violet">${icon('shield')}</span><span class="list-main"><b>操作留痕</b><span>调度、审核、导出与协议变更均写入审计日志，保留 3 年</span></span></div>
        <div class="list-row"><span class="list-ic li-red">${icon('alert')}</span><span class="list-main"><b>越权拦截</b><span>跨区查看与操作默认拒绝，需平台管理员临时授权</span></span></div>
      </div>

      <div class="page-cta"><button class="btn btn-dark" data-action="admin">${icon('shield')}进入管理后台演示</button></div>
    `);
  }

  /* ================= 智能设备 ================= */
  function openDevice() {
    openPage('智能设备', `
      <div class="dev-hero">
        <div class="dev-hero-top">
          <div><div class="dev-brand">CARE BAND · BLE 5.2</div><h2>${device.name}</h2></div>
          <span class="dev-badge"><i></i>已连接</span>
        </div>
        <div class="dev-hr"><b data-live-hr>${device.hr}</b><span>次 / 分 · 实时心率</span></div>
        <div class="dev-ecg"><svg viewBox="0 0 320 54" preserveAspectRatio="none"><path d="M0 30h37l8-18 10 36 9-30 8 18h33l6-24 9 40 7-22 6 6h183"/></svg></div>
        <div class="dev-hero-note">${icon('shield')} 心率异常守护已开启 · 每秒采集一次</div>
      </div>

      <div class="dev-stats">
        <div class="dev-stat"><b>${device.battery}<em>%</em></b><span>设备电量</span></div>
        <div class="dev-stat"><b>已佩戴</b><span>佩戴检测</span></div>
        <div class="dev-stat"><b>v1.2.4</b><span>固件版本</span></div>
      </div>

      <div class="section-head"><h3>异常心率守护</h3><span class="link">已开启</span></div>
      <div class="list-card">
        <div class="list-row">
          <span class="list-ic li-red">${icon('activity')}</span>
          <span class="list-main"><b>心率告警阈值</b><span>静息心率持续高于该值即触发</span></span>
          <button class="chip is-active" data-action="device-threshold" style="font-size:10.5px;padding:6px 10px">${device.threshold} 次/分</button>
        </div>
        <div class="list-row">
          <span class="list-ic li-amber">${icon('clock')}</span>
          <span class="list-main"><b>未确认自动报警</b><span>倒计时结束仍无操作，自动呼叫 120</span></span>
          <span style="font-size:11px;color:#F04438;font-weight:650">${device.confirm} 秒</span>
        </div>
        <div class="list-row">
          <span class="list-ic li-blue">${icon('bell')}</span>
          <span class="list-main"><b>响铃提示</b><span>检测异常时手环与手机同时响铃</span></span>
          <button class="switch ${device.ring ? 'is-on' : ''}" data-action="device-toggle" data-kind="ring" aria-label="响铃提示"></button>
        </div>
        <div class="list-row">
          <span class="list-ic li-violet">${icon('activity')}</span>
          <span class="list-main"><b>震动提示</b><span>强震动提醒，直到确认或报警</span></span>
          <button class="switch ${device.vibrate ? 'is-on' : ''}" data-action="device-toggle" data-kind="vibrate" aria-label="震动提示"></button>
        </div>
      </div>

      <div class="note">当手环检测到心率持续异常，会先响铃并震动提醒；手机同步弹出确认窗口。${device.confirm} 秒内未确认，将自动报警、通知紧急联系人并发送实时位置。</div>

      <div class="page-cta">
        <button class="btn btn-primary" data-action="device-sim">${icon('zap')}模拟心率异常（演示）</button>
        <button class="btn btn-ghost" data-action="device-test" style="margin-top:8px">${icon('bell')}测试响铃与震动</button>
      </div>
    `);
  }

  let deviceAlertTimer = null, deviceAlertOpen = false;
  let alarmBeepTimer = null, alarmVibeTimer = null, alarmAudio = null;

  function ensureAudio() {
    try {
      alarmAudio = alarmAudio || new (window.AudioContext || window.webkitAudioContext)();
      if (alarmAudio.state === 'suspended') alarmAudio.resume();
    } catch (e) { alarmAudio = null; }
  }

  function beep() {
    ensureAudio();
    if (!alarmAudio) return;
    const t = alarmAudio.currentTime;
    const o = alarmAudio.createOscillator();
    const g = alarmAudio.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(940, t);
    o.frequency.setValueAtTime(740, t + 0.18);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    o.connect(g); g.connect(alarmAudio.destination);
    o.start(t); o.stop(t + 0.4);
  }

  function startAlarmTone() {
    stopAlarmTone();
    if (device.ring) { beep(); alarmBeepTimer = setInterval(beep, 760); }
    if (device.vibrate && navigator.vibrate) {
      navigator.vibrate([260, 120, 260]);
      alarmVibeTimer = setInterval(() => { if (navigator.vibrate) navigator.vibrate([260, 120, 260]); }, 1600);
    }
  }

  function stopAlarmTone() {
    clearInterval(alarmBeepTimer);
    clearInterval(alarmVibeTimer);
    alarmBeepTimer = null; alarmVibeTimer = null;
    if (navigator.vibrate) navigator.vibrate(0);
  }

  function triggerDeviceAlert() {
    if (deviceAlertOpen) return;
    deviceAlertOpen = true;
    device.hr = 138;
    const layer = $('#deviceAlertLayer');
    layer.innerHTML = `
      <div class="da-heart">${icon('heart')}</div>
      <div class="da-eyebrow">HEART RATE ALERT</div>
      <h2 class="da-title">检测到心率异常</h2>
      <p class="da-desc">心率 <b>138</b> 次 / 分，已持续 12 秒<br/>${device.name} 正在响铃并震动提醒</p>
      <div class="da-ring"><span id="daNum">${device.confirm}</span><small>秒</small></div>
      <p class="da-hint">如你安全，请点击下方确认；<br/>未确认将自动报警</p>
      <div class="da-actions">
        <button class="da-safe" data-action="device-safe">${icon('check')}我没事，取消报警</button>
        <button class="da-sos" data-action="device-sos">${icon('phone-call')}需要帮助，立即呼救</button>
      </div>
      <p class="da-foot"><i></i>正在响铃 · 震动提示 · ${device.confirm} 秒后自动报警</p>`;
    layer.classList.add('is-open');
    startAlarmTone();

    let n = device.confirm;
    clearInterval(deviceAlertTimer);
    deviceAlertTimer = setInterval(() => {
      n--;
      if (n <= 0) { autoDeviceAlarm(); return; }
      const el = $('#daNum');
      if (!el) { clearInterval(deviceAlertTimer); return; }
      el.textContent = n;
      el.animate([{ transform: 'scale(1.16)', opacity: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'ease-out' });
      if (navigator.vibrate) navigator.vibrate(24);
    }, 1000);
  }

  function closeDeviceAlert() {
    clearInterval(deviceAlertTimer);
    deviceAlertTimer = null;
    stopAlarmTone();
    deviceAlertOpen = false;
    const layer = $('#deviceAlertLayer');
    layer.classList.remove('is-open');
    setTimeout(() => { if (!deviceAlertOpen) layer.innerHTML = ''; }, 280);
  }

  function autoDeviceAlarm() {
    closeDeviceAlert();
    device.hr = 76;
    toast('15 秒未确认，已自动报警并通知紧急联系人');
    openDispatch();
  }

  function testDeviceAlarm() {
    ensureAudio();
    beep();
    setTimeout(beep, 420);
    if (navigator.vibrate) navigator.vibrate([220, 110, 220]);
    toast('已触发响铃与震动测试，请留意手机反馈');
  }

  /* ================= 呼救流程 ================= */
  let dispatchTimers = [];
  let holdRAF = null, holdStart = 0, holdDone = false;
  const HOLD_MS = 2000;

  /* 车载语音与警笛（演示） */
  let activeVehicle = null;

  function speakAlert(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = 1; u.pitch = 1; u.volume = 1;
      window.speechSynthesis.speak(u);
    } catch (e) { /* 忽略不支持语音的环境 */ }
  }

  function startSiren() {
    ensureAudio();
    if (!alarmAudio) return;
    stopSiren();
    let high = true;
    const one = () => {
      if (!alarmAudio) return;
      try {
        const t = alarmAudio.currentTime;
        const o = alarmAudio.createOscillator();
        const g = alarmAudio.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(high ? 880 : 640, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.1, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        o.connect(g); g.connect(alarmAudio.destination);
        o.start(t); o.stop(t + 0.42);
        high = !high;
      } catch (e) { /* 忽略音频异常 */ }
    };
    one();
    Timers.interval('siren', one, 440);
    Timers.timeout('siren', () => stopSiren(), 6500);
  }

  function stopSiren() {
    Timers.clear('siren');
  }

  function pickVehicle() {
    return fleetOf().find(v => v.status === 'patrol' && v.battery > 40) || null;
  }

  function openCountdown() {
    if (!hasAgreedLegal()) {
      showLegal(true);
      toast('请先阅读并同意《法律声明与免责协议》');
      return;
    }
    const layer = $('#countdownLayer');
    const sc = s();
    layer.innerHTML = `
      <div class="cd-eyebrow">EMERGENCY SOS</div>
      <div class="cd-ring"><div class="cd-num" id="cdNum">5</div></div>
      <div class="cd-title">即将呼叫 120 急救中心</div>
      <div class="cd-desc">将同时通知你的紧急联系人<br/>并共享实时位置与健康档案</div>
      <div class="cd-loc">${icon('pin')}${sc.place} · 已获取精准定位</div>
      <button class="cd-cancel" data-action="cancel-countdown">取 消 呼 救</button>
      <div class="cd-hint">演示模式：倒计时结束后进入模拟调度，不会真实拨打 120<br/>继续即同意《免责声明》并授权共享必要信息</div>`;
    layer.classList.add('is-open');
    announce('呼救倒计时开始，5 秒后进入模拟调度，可点击取消呼救');
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);

    let n = 5;
    Timers.clear('countdown');
    Timers.interval('countdown', () => {
      n--;
      const num = $('#cdNum');
      if (!num) { Timers.clear('countdown'); return; }
      if (n <= 0) {
        Timers.clear('countdown');
        layer.classList.remove('is-open');
        layer.innerHTML = '';
        openDispatch();
        return;
      }
      num.textContent = n;
      if (num && num.animate) num.animate([{ transform: 'scale(1.18)', opacity: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'ease-out' });
      if (navigator.vibrate) navigator.vibrate(30);
    }, 1000);
  }

  function cancelCountdown() {
    Timers.clear('countdown');
    $('#countdownLayer').classList.remove('is-open');
    setTimeout(() => { $('#countdownLayer').innerHTML = ''; }, 260);
    toast('已取消呼救，如需帮助请重新长按按钮');
  }

  function dispatchStepHTML(veh) {
    const sc = s();
    const steps = [
      ['已获取你的精准定位', '北纬 28.21° · 东经 112.87° · 误差 8 米'],
      ['已同步至 120 急救中心', '任务编号 #20241202-0871 · 已受理'],
      ['AI 正在匹配最近救援力量', '综合距离、专业能力与在线状态']
    ];
    if (veh) {
      steps.push([veh.name + ' 智能急救车已启动', '车载语音警报开启 · 预计 ' + veh.eta + ' 分钟到达']);
    }
    steps.push([sc.doctor + ' 已接单，正在赶来', sc.clinic + ' · 预计 ' + sc.eta + ' 分钟到达']);
    steps.push([sc.vol + ' 已出发，携带急救包', '可先行实施心肺复苏，保持电话畅通']);
    return steps.map((st, i) => `
      <div class="tl-item ${i === 0 ? 'is-active' : ''}" data-step="${i}">
        <div class="tl-dot">${icon('check')}</div>
        <div class="tl-txt"><b>${st[0]}</b><span>${st[1]}</span></div>
      </div>`).join('');
  }

  function dispatchMapHTML(veh) {
    const sc = s();
    return `
      ${mapBase(false)}
      <svg class="basemap" viewBox="0 0 100 100" preserveAspectRatio="none" style="z-index:2">
        <path d="M70 38 C66 45 60 53 55 60" fill="none" stroke="#F04438" stroke-width="2.2"
          stroke-linecap="round" stroke-dasharray="2.4 2.2" vector-effect="non-scaling-stroke"
          opacity=".85"/>
      </svg>
      <div class="mpin mpin--clinic" style="left:26%;top:36%"><div class="mpin__dot">${icon('heart')}</div><div class="mpin__label">${sc.clinic.substring(0, 6)}</div></div>
      <div class="mpin mpin--aed" style="left:18%;top:66%"><div class="mpin__dot">${icon('zap')}</div><div class="mpin__label">AED</div></div>
      ${veh ? `<div class="mpin mpin--truck dm-truck" id="dmTruck" style="left:${veh.pos.x}%;top:${veh.pos.y}%">
        <div class="mpin__dot">${icon('truck')}</div><div class="mpin__label">${veh.name} · 赶来中</div>
      </div>` : ''}
      <div class="mpin mpin--vol" style="left:70%;top:38%"><div class="mpin__dot">${icon('user')}</div><div class="mpin__label">${sc.vol} · 赶来中</div></div>
      <div class="mpin mpin--me" style="left:55%;top:62%"><div class="mpin__dot">${icon('navigation')}</div><div class="mpin__label">我的位置</div></div>`;
  }

  function openDispatch(opts) {
    opts = opts || {};
    const sc = s();
    if (activeVehicle) {
      activeVehicle.status = activeVehicle.battery <= 40 ? 'charging' : 'patrol';
      activeVehicle = null;
    }
    dispatchTimers.forEach(clearTimeout);
    dispatchTimers = [];
    stopSiren();
    let veh = opts.vehicleId ? findVehicle(opts.vehicleId) : pickVehicle();
    if (veh && veh.status === 'charging') {
      toast('该车正在充电，已自动调度其他待命车辆');
      veh = pickVehicle();
    }
    if (veh && veh.status !== 'patrol') veh = pickVehicle();
    if (veh) {
      veh.status = 'dispatch';
      activeVehicle = veh;
      startSiren();
      speakAlert('急救车辆已启动，请前方车辆和行人注意避让');
    }
    const layer = $('#dispatchLayer');
    layer.innerHTML = `
      <div class="dispatch-map">
        ${dispatchMapHTML(veh)}
        <div class="dm-top">
          <button class="ic-btn" data-action="close-dispatch">${icon('close')}</button>
          <div class="dm-status" id="dmStatus"><i></i>救援进行中</div>
        </div>
        <div class="dm-eta">
          <span>${veh ? veh.name + ' 预计到达' : sc.vol + ' 预计到达'}</span>
          <b>${veh ? veh.eta : sc.eta} 分钟<em>· ${veh ? veh.zone : sc.resources[1].dist}</em></b>
          <div class="eta-ai">${icon('zap')} AI 智能调度中</div>
        </div>
      </div>
      <div class="dm-sheet">
        <div class="dm-handle"></div>
        <div class="dm-title">
          <div><h2>呼救已发出</h2><p>不要挂断，保持电话畅通</p></div>
          <span class="live-badge"><i></i>实时同步</span>
        </div>
        <div class="demo-line">${icon('info')}演示模式 · 未接入真实 120 与急救车辆，不会真实拨号</div>

        <div class="timeline">${dispatchStepHTML(veh)}</div>

        ${veh ? `<div class="veh-alert is-live">
          <i>${icon('volume')}</i>
          <div><b>车载语音警报已启动</b><span>“急救车辆已启动，请前方车辆行人注意避让”</span></div>
          <button data-action="veh-voice">重播</button>
        </div>` : ''}

        <div class="dm-res">
          <div class="dm-res-head"><b>正在赶来的救援力量</b><span>由近到远自动匹配</span></div>
          ${veh ? `<div class="res-row">
            <div class="res-ic" style="background:#FFF6E8;color:#B54708">${icon('truck')}</div>
            <div class="res-row-main"><b>${veh.name} · 智能急救车</b><span>车载 AED 与急救物资 · 已出警</span></div>
            <span class="res-eta">${veh.eta} 分钟</span>
            <button class="mini-call" data-action="call" data-target="vehicle">${icon('phone')}</button>
          </div>` : ''}
          <div class="res-row">
            <div class="res-ic clinic">${icon('heart')}</div>
            <div class="res-row-main"><b>${sc.doctor} · ${sc.doctorRole.split(' · ')[0]}</b><span>${sc.clinic} · 已接单</span></div>
            <span class="res-eta">${sc.eta} 分钟</span>
            <button class="mini-call" data-action="call" data-target="doctor">${icon('phone')}</button>
          </div>
          <div class="res-row">
            <div class="res-ic vol">${icon('user')}</div>
            <div class="res-row-main"><b>${sc.vol}</b><span>${sc.volRole} · 已出发</span></div>
            <span class="res-eta">${sc.eta} 分钟</span>
            <button class="mini-call" data-action="call" data-target="vol">${icon('phone')}</button>
          </div>
          <div class="res-row">
            <div class="res-ic aed">${icon('zap')}</div>
            <div class="res-row-main"><b>${sc.aed} · AED</b><span>已通知管理人员取出</span></div>
            <span class="res-eta">${sc.aedDist}</span>
          </div>
        </div>

        <button class="guide-entry" data-action="video-guide">
          <span class="ge-ic">${icon('video')}</span>
          <span class="ge-main"><b>视频连线 · 急救指导</b><span>120 调度员远程看着你做，一步一步来</span></span>
          <span class="ge-go">接通</span>
        </button>

        <div class="dm-actions">
          <button class="btn btn-primary" data-action="call" data-target="120">${icon('phone-call')}一键通话 120</button>
          <button class="btn btn-ghost" data-action="cancel-dispatch">${icon('close')}取消呼救</button>
        </div>
      </div>`;
    layer.classList.add('is-open');
    announce(veh ? '已派出' + veh.name + '智能急救车，正在赶往现场，车载语音警报已启动。' : '呼救已发出，正在联系附近救援力量。');

    if (veh) {
      const truck = $('#dmTruck');
      if (truck) setTimeout(() => { truck.style.left = '51%'; truck.style.top = '58%'; }, 260);
    }

    dispatchTimers.forEach(clearTimeout);
    dispatchTimers = [];
    const items = () => $$('#dispatchLayer .tl-item');
    const mark = (i) => {
      items().forEach((el, idx) => {
        el.classList.toggle('is-done', idx < i);
        el.classList.toggle('is-active', idx === i);
      });
    };
    const total = items().length;
    let delay = 1000;
    for (let i = 1; i < total; i++) {
      const idx = i;
      dispatchTimers.push(setTimeout(() => {
        mark(idx);
        if (veh && idx === 3) toast(veh.name + ' 已启动，车外语音警报已开启');
        if (idx === total - 2) toast(sc.doctor + ' 已接单，预计 ' + sc.eta + ' 分钟到达');
      }, delay));
      delay += 1100;
    }
    dispatchTimers.push(setTimeout(() => {
      items().forEach(el => { el.classList.add('is-done'); el.classList.remove('is-active'); });
      const badge = $('#dmStatus');
      if (badge) badge.innerHTML = '<i></i>救援力量已就位';
      toast('救援力量已就位，请保持电话畅通');
    }, delay + 1400));
  }

  function closeDispatch(cancelled) {
    dispatchTimers.forEach(clearTimeout);
    dispatchTimers = [];
    stopSiren();
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
    if (activeVehicle) {
      activeVehicle.status = activeVehicle.battery <= 40 ? 'charging' : 'patrol';
      activeVehicle = null;
      if (state.tab === 'fleet') renderFleet();
    }
    $('#dispatchLayer').classList.remove('is-open');
    setTimeout(() => { $('#dispatchLayer').innerHTML = ''; }, 400);
    announce('调度已结束，车辆已恢复待命');
    if (cancelled) toast('已取消呼救，如需帮助请重新长按呼救');
  }

  /* ================= 通话 ================= */
  function callConfig(target, el) {
    const sc = s();
    if (target === '120') return { name: '120 急救中心', role: '紧急医疗救援热线', initial: '120', tag: '已自动发送定位与健康档案' };
    if (target === 'doctor') return { name: sc.doctor, role: sc.doctorRole, initial: sc.doctor.charAt(0), tag: '正在通过急救专线接通' };
    if (target === 'vol') return { name: sc.vol, role: sc.volRole, initial: sc.vol.charAt(0), tag: '志愿者正在赶来，可远程指导急救' };
    if (target === 'vehicle') {
      const v = activeVehicle || homeVehicle();
      return { name: v.name, role: '智能急救车 · 车载对讲', initial: '车', tag: '可与随车急救员实时通话，舱门已授权' };
    }
    if (target === 'contact') return { name: el.dataset.name, role: '紧急联系人', initial: el.dataset.name.charAt(0), tag: '已同时短信发送你的位置' };
    return { name: '紧急联系人', role: '家属', initial: '家', tag: '呼救时已自动通知' };
  }

  function openCall(cfg) {
    const layer = $('#callLayer');
    layer.innerHTML = `
      <div class="call-top">
        <div class="call-avatar">${cfg.initial}</div>
        <div class="call-name">${cfg.name}</div>
        <div class="call-role">${cfg.role}</div>
        <div class="call-status" id="callStatus">正在呼叫…</div>
        <div class="call-timer" id="callTimer">00:00</div>
        <div class="call-demo">${icon('info')}演示模式 · 不会真实拨打或产生话费</div>
        <div class="call-tag">${icon('shield')}${cfg.tag}</div>
      </div>
      <div class="call-bottom">
        <div class="call-actions">
          <button class="call-act" data-action="call-toggle" data-kind="mute"><i>${icon('mic')}</i>静音</button>
          <button class="call-act" data-action="call-toggle" data-kind="speaker"><i>${icon('volume')}</i>免提</button>
          <button class="call-act" data-action="call-toggle" data-kind="keypad"><i>${icon('plus')}</i>更多</button>
        </div>
        <button class="call-end" data-action="end-call" aria-label="挂断">${icon('phone')}</button>
      </div>`;
    layer.classList.add('is-open');
    layer.classList.remove('is-connected');

    Timers.clear('call');
    Timers.timeout('call', () => {
      layer.classList.add('is-connected');
      const st = $('#callStatus');
      if (st) st.textContent = '通话中 · 已接通';
      let sec = 0;
      Timers.interval('call', () => {
        sec++;
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        const t = $('#callTimer');
        if (t) t.textContent = m + ':' + ss;
      }, 1000);
    }, 2200);
  }

  function endCall() {
    Timers.clear('call');
    $('#callLayer').classList.remove('is-open');
    setTimeout(() => { $('#callLayer').innerHTML = ''; }, 260);
    toast('通话已结束，救援仍在继续');
  }

  /* ================= 底部弹层 ================= */
  function closeSheet() {
    const layer = $('#sheetLayer');
    layer.classList.remove('is-open');
    setTimeout(() => { layer.innerHTML = ''; }, 280);
  }

  function openContactSheet() {
    const layer = $('#sheetLayer');
    layer.innerHTML = `
      <div class="sheet-mask" data-action="close-sheet"></div>
      <div class="sheet-panel">
        <div class="sheet-head">
          <div class="ai-ic" style="background:linear-gradient(140deg,#FF8A7A,#E0241D)">${icon('users')}</div>
          <div><b>紧急联系人</b><span>点击即可一键拨号</span></div>
          <button class="ic-btn" data-action="close-sheet">${icon('close')}</button>
        </div>
        <div style="padding:16px 16px calc(20px + env(safe-area-inset-bottom));overflow-y:auto">
          ${state.contacts.map(ct => `
            <div class="contact-card">
              <div class="contact-av ${ct.color}">${ct.name.charAt(0)}</div>
              <div class="contact-main"><b>${ct.name}<span style="font-size:9px;color:#A8AEBA;margin-left:6px">${ct.rel}</span></b><span>${ct.phone}</span></div>
              <button class="contact-call" data-action="call" data-target="contact" data-name="${ct.name}">${icon('phone')}</button>
            </div>`).join('')}
          <div class="contact-card" style="background:#FFF6F4;border:1px solid #FFE3DD;box-shadow:none">
            <div class="contact-av" style="background:linear-gradient(140deg,#FF8A7A,#E0241D)">120</div>
            <div class="contact-main"><b>120 急救中心</b><span>已同步位置，可直接通话</span></div>
            <button class="contact-call" data-action="call" data-target="120">${icon('phone')}</button>
          </div>
        </div>
      </div>`;
    requestAnimationFrame(() => layer.classList.add('is-open'));
  }

  const AI_RULES = [
    {
      keys: ['晕', '倒地', '无意识', '没有呼吸', '心跳', '昏迷', '抽搐'],
      reply: '<b>疑似心脏骤停，请立即行动：</b><br/>1. 轻拍双肩、大声呼唤，观察胸廓 10 秒；<br/>2. 无正常呼吸，立刻让人拨打 120 并取 AED；<br/>3. 双手交叠在两乳头连线中点，垂直按压 5–6 cm，频率 100–120 次/分，不要停。<br/><br/>保持通话，120 调度员会远程指导你。',
      call: true
    },
    {
      keys: ['噎', '呛', '异物', '卡住', '喘不上'],
      reply: '<b>气道异物梗阻：</b><br/>1. 还能咳嗽就鼓励用力咳嗽；<br/>2. 不能说话、面色发绀，立即站到身后做腹部冲击：拳眼置于肚脐上方两指，快速向内向上冲击；<br/>3. 婴儿用背部拍击 + 胸部按压，孕妇改用胸部冲击；<br/>4. 失去意识立即开始心肺复苏并拨打 120。'
    },
    {
      keys: ['出血', '流血', '割伤', '伤口'],
      reply: '<b>止血优先直接压迫：</b><br/>1. 用干净纱布或毛巾压住伤口，持续用力 10 分钟以上；<br/>2. 不要频繁掀开查看，出血减缓后加压包扎；<br/>3. 四肢大出血可抬高患肢，仍无法止血立即拨打 120；<br/>4. 扎入体内的异物不要自行拔出。',
      call: true
    },
    {
      keys: ['烫', '烧', '烧伤', '开水'],
      reply: '<b>烫伤记住「冲、脱、泡、盖、送」：</b><br/>1. 流动冷水冲洗 15–20 分钟；<br/>2. 小心脱去或剪开衣物，粘连处不要硬扯；<br/>3. 继续冷水浸泡降温；<br/>4. 用干净纱布覆盖，尽快送医。<br/><br/>不要涂牙膏、酱油或冰敷。'
    },
    {
      keys: ['中暑', '热', '头晕', '烈日'],
      reply: '<b>中暑处理：</b><br/>1. 迅速转移到阴凉通风处，解开衣物；<br/>2. 用湿毛巾擦拭颈部、腋下、腹股沟降温；<br/>3. 意识清醒者少量多次补充含盐饮品；<br/>4. 意识不清、高热无汗立即拨打 120，不要喂水。',
      call: true
    },
    {
      keys: ['溺水', '落水', '水里'],
      reply: '<b>溺水救援：</b><br/>1. 先确保自身安全，从岸上递物施救，不要贸然下水；<br/>2. 上岸后先清理口鼻、开放气道，给予 2 次人工呼吸；<br/>3. 无呼吸立即开始 30:2 心肺复苏；<br/>4. 不要先控水、不要倒挂，会延误抢救。',
      call: true
    },
    {
      keys: ['骨折', '扭伤', '崴脚', '摔'],
      reply: '<b>骨折与扭伤：</b><br/>1. 保持受伤部位制动，不要强行复位；<br/>2. 用木板、硬纸板等临时固定，范围超过上下两个关节；<br/>3. 扭伤 48 小时内冷敷，每次 15–20 分钟；<br/>4. 明显畸形、剧痛或无法负重，尽快就医。'
    }
  ];

  function aiReply(text) {
    const t = text.toLowerCase();
    const hit = AI_RULES.find(r => r.keys.some(k => t.includes(k)));
    if (hit) return hit;
    return {
      reply: '我已准备好帮助你。可以告诉我：<br/>• 伤者是否清醒、有无呼吸？<br/>• 发生了什么（出血 / 噎住 / 烫伤 / 摔倒）？<br/><br/>情况紧急请直接长按首页的红色呼救按钮，或拨打 120。',
      call: true
    };
  }

  function appendMsg(html, mine) {
    const body = $('#chatBody');
    if (!body) return null;
    const div = document.createElement('div');
    div.className = 'msg ' + (mine ? 'msg--me' : 'msg--ai');
    div.innerHTML = html;
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
    return div;
  }

  function openAssistant() {
    const layer = $('#sheetLayer');
    layer.innerHTML = `
      <div class="sheet-mask" data-action="close-sheet"></div>
      <div class="sheet-panel" style="height:74%">
        <div class="sheet-head">
          <div class="ai-ic">${icon('zap')}</div>
          <div><b>AI 急救助手</b><span>7×24 在线 · 语音与文字均可</span></div>
          <button class="ic-btn" data-action="close-sheet">${icon('close')}</button>
        </div>
        <div class="chat-body" id="chatBody">
          <div class="msg msg--ai">你好，我是 AI 急救助手。描述伤者情况，我会给出分步骤的急救指引。<br/><br/><b>情况紧急时，请优先长按首页红色按钮呼叫 120。</b></div>
        </div>
        <div class="chat-chips">
          ${['有人晕倒了', '被噎住了', '大量出血', '烫伤了', '中暑了', '溺水了'].map(x => `<button data-action="chat-quick" data-text="${x}">${x}</button>`).join('')}
        </div>
        <div class="chat-disclaimer">AI 建议不能替代专业医疗诊断，紧急情况请立即拨打 120</div>
        <div class="chat-input">
          <input id="chatInput" placeholder="描述伤者情况，例如：老人突然倒地…" />
          <button data-action="chat-send" aria-label="发送">${icon('send')}</button>
        </div>
      </div>`;
    requestAnimationFrame(() => layer.classList.add('is-open'));
  }

  function sendChat(text) {
    const t = String(text || '').trim();
    if (!t) return;
    appendMsg(esc(t), true);
    const typing = appendMsg('<span class="msg-typing"><i></i><i></i><i></i></span>', false);
    setTimeout(() => {
      const res = aiReply(t);
      if (typing) typing.remove();
      const div = appendMsg(res.reply + (res.call ? '<div class="msg-actions"><button data-action="call" data-target="120">拨打 120</button><button data-action="course" data-id="cpr">学习 CPR</button></div>' : ''), false);
      if (div) div.scrollIntoView({ block: 'end' });
    }, 720);
  }

  /* ================= 节拍器 ================= */
  let metroCount = 0, metroRunning = false;
  function ensureMetro() {
    let layer = $('#metroLayer');
    if (layer) return layer;
    layer = document.createElement('div');
    layer.className = 'metro-layer';
    layer.id = 'metroLayer';
    layer.innerHTML = `
      <button class="ic-btn metro-close" data-action="close-metro">${icon('close')}</button>
      <div class="metro-pulse">${icon('heart')}</div>
      <div class="metro-bpm">110<em>次 / 分</em></div>
      <div class="metro-label">跟随节拍，垂直按压 5–6 cm</div>
      <div class="metro-count" id="metroCount">已按压 0 次</div>
      <button class="btn btn-soft" id="metroBtn" data-action="toggle-metro" style="width:auto;padding:12px 34px;margin-top:26px">暂停</button>`;
    $('.phone__screen').appendChild(layer);
    return layer;
  }

  function startMetro() {
    const layer = ensureMetro();
    metroCount = 0;
    $('#metroCount').textContent = '已按压 0 次';
    $('#metroBtn').textContent = '暂停';
    layer.classList.add('is-open', 'is-beating');
    Timers.clear('metro');
    metroRunning = true;
    Timers.interval('metro', () => {
      metroCount++;
      const el = $('#metroCount');
      if (el) el.textContent = '已按压 ' + metroCount + ' 次';
    }, 545);
  }

  function stopMetro() {
    Timers.clear('metro');
    metroRunning = false;
    const layer = $('#metroLayer');
    if (layer) layer.classList.remove('is-open', 'is-beating');
  }

  function toggleMetro() {
    const layer = $('#metroLayer');
    if (!layer) return;
    const btn = $('#metroBtn');
    if (metroRunning) {
      Timers.clear('metro');
      metroRunning = false;
      layer.classList.remove('is-beating');
      btn.textContent = '继续';
    } else {
      metroRunning = true;
      layer.classList.add('is-beating');
      btn.textContent = '暂停';
      Timers.interval('metro', () => {
        metroCount++;
        const el = $('#metroCount');
        if (el) el.textContent = '已按压 ' + metroCount + ' 次';
      }, 545);
    }
  }

  /* ================= 志愿者中心 ================= */
  function volSelf() {
    return Object.assign({}, window.JJ_DATA.selfVolunteer, { hours: volState.hours });
  }

  function taskStatus(t) {
    if (volState.done.includes(t.id)) return 'done';
    if (volState.accepted.includes(t.id)) return 'accepted';
    return 'open';
  }

  function openVolunteer() {
    const self = volSelf();
    const vols = window.JJ_DATA.volunteers[state.scenario];
    const tasks = window.JJ_DATA.tasks[state.scenario];
    const onDuty = volState.duty;
    openPage('志愿者中心', `
      <div class="vol-hero">
        <div class="vol-hero-top">
          <div class="vol-ava">陈</div>
          <div class="vol-id"><b>${self.name} <span class="vol-star">${'★'.repeat(self.stars)}</span></b><span>${self.level} · ${s().place}</span></div>
          <button class="vol-duty ${onDuty ? 'is-on' : ''}" data-action="vol-duty" role="switch" aria-checked="${onDuty}">
            <i></i>${onDuty ? '值守中' : '未值守'}
          </button>
        </div>
        <div class="vol-stats">
          <div><b>${self.hours.toFixed(1)}<em>h</em></b><span>累计服务</span></div>
          <div><b>${volState.done.length}<em>次</em></b><span>完成任务</span></div>
          <div><b>${self.certs.length}<em>项</em></b><span>持证</span></div>
        </div>
      </div>

      <div class="note" style="padding-top:14px">${onDuty ? '你已进入值守状态，辖区内有急救事件时将优先收到任务提醒。' : '开启值守后，系统会把附近的急救任务优先推送给你。'}</div>

      <div class="section-head"><h3>待接任务</h3><span class="link">${tasks.filter(t => taskStatus(t) === 'open').length} 个可接</span></div>
      <div class="task-list">
        ${tasks.map(t => {
          const st = taskStatus(t);
          return `<div class="task-card">
            <div class="task-main">
              <div class="task-title">${t.title}</div>
              <div class="task-meta">${t.time} · ${t.need} · ${t.dist}</div>
            </div>
            ${st === 'open' ? `<button class="task-btn" data-action="vol-accept" data-id="${t.id}">接单</button>` : ''}
            ${st === 'accepted' ? `<button class="task-btn is-going" data-action="vol-done" data-id="${t.id}">完成签到</button>` : ''}
            ${st === 'done' ? `<span class="task-done">已完成</span>` : ''}
          </div>`;
        }).join('')}
      </div>

      <div class="section-head"><h3>附近志愿者</h3><span class="link">${vols.filter(v => v.status === 'online').length} 人在线</span></div>
      <div class="list-card">
        ${vols.map(v => `<div class="list-row">
          <span class="list-ic ${v.status === 'online' ? 'li-teal' : 'li-gray'}">${icon('user')}</span>
          <span class="list-main"><b>${v.name} · ${v.level}</b><span>${v.role} · ${v.hours} 小时 · ${v.certs}</span></span>
          <span class="vol-on ${v.status}">${v.status === 'online' ? '在线' : '离线'}</span>
        </div>`).join('')}
      </div>

      <div class="list-card" style="margin-top:12px">
        <button class="list-row" data-action="vol-training" style="width:100%;text-align:left">
          <span class="list-ic li-blue">${icon('award')}</span>
          <span class="list-main"><b>急救培训与证书</b><span>${self.certs.join(' · ')}</span></span>
          <span class="chev">${icon('chevron-right')}</span>
        </button>
      </div>
      <div class="note">服务时长由接单、到场签到与完成记录自动累计，可在管理后台按辖区审核与导出。</div>
    `);
    announce('志愿者中心，当前' + (onDuty ? '值守中' : '未值守'));
  }

  function findTask(id) {
    return Object.values(window.JJ_DATA.tasks).flat().find(t => t.id === id);
  }

  /* ================= AED 设备与巡检 ================= */
  function aedOf(id) {
    return Object.values(window.JJ_DATA.aeds).flat().find(a => a.id === id);
  }

  function aedView(a) {
    const rec = aedState[a.id];
    if (rec) return { label: '正常', cls: 'ok', last: rec.lastCheck, by: rec.by };
    return { label: a.status === 'normal' ? '正常' : '待巡检', cls: a.status === 'normal' ? 'ok' : 'warn', last: a.lastCheck, by: a.manager };
  }

  function openAed(id) {
    const a = aedOf(id);
    if (!a) return;
    const st = aedView(a);
    openPage('AED 设备', `
      <div class="aed-hero">
        <div class="aed-hero-ic">${icon('zap')}</div>
        <div class="aed-hero-main">
          <b>${a.name}</b><span>${a.address}</span>
        </div>
        <span class="aed-badge ${st.cls}">${st.label}</span>
      </div>
      <div class="aed-facts">
        <div><span>距离</span><b>${a.dist}</b></div>
        <div><span>开放时间</span><b>${a.hours}</b></div>
        <div><span>设备电量</span><b>${a.battery}</b></div>
        <div><span>电极片效期</span><b>${a.electrode}</b></div>
      </div>
      <div class="list-card">
        <div class="list-row"><span class="list-ic li-teal">${icon('user')}</span><span class="list-main"><b>设备负责人</b><span>${a.manager}</span></span></div>
        <div class="list-row"><span class="list-ic li-blue">${icon('clock')}</span><span class="list-main"><b>最近巡检</b><span>${st.last} · ${st.by}</span></span></div>
      </div>
      <div class="page-cta">
        <button class="btn btn-primary" data-action="aed-inspect" data-id="${a.id}">${icon('check')}上报巡检结果</button>
        <button class="btn btn-ghost" data-action="navigate" data-name="${a.name}">${icon('navigation')}导航前往</button>
      </div>
      <div class="note">巡检内容：设备在位、电量与电极片效期正常、取用通道畅通。巡检记录将同步管理后台。</div>
    `);
  }

  function inspectAed(id) {
    const a = aedOf(id);
    if (!a) return;
    const today = new Date().toISOString().slice(0, 10);
    aedState[id] = { lastCheck: today, by: volSelf().name };
    saveAed();
    if (window.JJ_API) window.JJ_API.enqueue('aed.inspection', { aedId: id, place: a.place, lastCheck: today, by: volSelf().name });
    openAed(id);
    announce(a.name + ' 巡检已上报，设备状态正常');
    toast('巡检已上报：' + a.name);
  }

  /* ================= 视频急救指导 ================= */
  const GUIDE_STEPS = [
    { t: '确认现场安全', d: '先观察周围环境，确认没有车辆、触电、火源等二次伤害风险。', tip: '不要贸然进入危险区域' },
    { t: '判断意识与呼吸', d: '轻拍双肩、大声呼唤，观察胸廓起伏 5–10 秒，同时让人拨打 120。', tip: '判断时间不要超过 10 秒' },
    { t: '开始胸外按压', d: '掌根置于两乳头连线中点，垂直下压 5–6 cm，频率 100–120 次/分。', tip: '跟着节拍器，让胸廓充分回弹' },
    { t: '取来 AED 并除颤', d: 'AED 到达后立即开机，按语音提示贴片，分析心律时所有人离开患者。', tip: '电击后立即继续按压' }
  ];
  let guideIdx = 0, guideSecs = 0;

  function guideTimerText() {
    const m = String(Math.floor(guideSecs / 60)).padStart(2, '0');
    const sec = String(guideSecs % 60).padStart(2, '0');
    return m + ':' + sec;
  }

  function openGuide() {
    guideIdx = 0;
    guideSecs = 0;
    const layer = $('#guideLayer');
    layer.innerHTML = `
      <div class="guide-mask"></div>
      <div class="guide-panel" role="document">
        <div class="guide-video">
          <div class="guide-remote">
            <div class="guide-doc">${icon('user')}</div>
            <div class="guide-live"><i></i>120 调度员 · 王医生</div>
            <div class="guide-wave"><span></span><span></span><span></span><span></span><span></span></div>
            <div class="guide-self"><span>我</span></div>
            <div class="guide-demo">演示画面 · 非真实视频</div>
          </div>
          <button class="guide-close" data-action="close-guide" aria-label="结束指导">${icon('close')}</button>
        </div>
        <div class="guide-body">
          <div class="guide-head"><b>视频已接通，我会一步一步指导你</b><span id="guideTimer">00:00</span></div>
          <div class="guide-progress">${GUIDE_STEPS.map((x, i) => `<i class="${i === 0 ? 'is-on' : ''}" data-guide-dot="${i}"></i>`).join('')}</div>
          <div id="guideStep"></div>
          <div class="guide-actions">
            <button class="btn btn-ghost" data-action="close-guide">结束</button>
            <button class="btn btn-primary" data-action="guide-next" id="guideNext">下一步</button>
          </div>
          <div class="demo-line">${icon('info')}演示模式 · 视频与调度员均为模拟，不会建立真实通话</div>
        </div>
      </div>`;
    renderGuideStep();
    layer.classList.add('is-open');
    Timers.clear('guide');
    Timers.interval('guide', () => {
      guideSecs++;
      const t = $('#guideTimer');
      if (t) t.textContent = guideTimerText();
    }, 1000);
    announce('视频急救指导已接通，第 1 步：' + GUIDE_STEPS[0].t);
  }

  function renderGuideStep() {
    const st = GUIDE_STEPS[guideIdx];
    const box = $('#guideStep');
    if (!box) return;
    box.innerHTML = `
      <div class="guide-step-no">STEP ${guideIdx + 1} / ${GUIDE_STEPS.length}</div>
      <h3>${st.t}</h3>
      <p>${st.d}</p>
      <div class="guide-tip">${icon('info')}${st.tip}</div>`;
    $$('[data-guide-dot]').forEach((el, i) => el.classList.toggle('is-on', i <= guideIdx));
    const next = $('#guideNext');
    if (next) next.textContent = guideIdx === GUIDE_STEPS.length - 1 ? '完成指导' : '下一步';
    announce('第 ' + (guideIdx + 1) + ' 步：' + st.t + '。' + st.d);
  }

  function nextGuideStep() {
    if (guideIdx < GUIDE_STEPS.length - 1) {
      guideIdx++;
      renderGuideStep();
      return;
    }
    closeGuide();
    toast('视频指导已完成，请保持电话畅通等待救援');
  }

  function closeGuide() {
    Timers.clear('guide');
    const layer = $('#guideLayer');
    if (!layer) return;
    layer.classList.remove('is-open');
    setTimeout(() => { layer.innerHTML = ''; }, 320);
    announce('视频指导已结束');
  }


  function handleCallTarget(target, el) {
    if (target === 'family') { openContactSheet(); return; }
    if (target === 'contact') { openCall(callConfig('contact', el)); return; }
    openCall(callConfig(target, el));
  }

  document.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (tab) { switchTab(tab.dataset.tab); return; }

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;

    switch (a) {
      case 'call': handleCallTarget(el.dataset.target, el); break;
      case 'contacts': openContactSheet(); break;
      case 'assistant': openAssistant(); break;
      case 'health': openHealth(); break;
      case 'device': openDevice(); break;
      case 'legal-page': openLegalPage(); break;
      case 'legal-agree': agreeLegal(); break;
      case 'legal-cancel': closeLegal(); toast('未同意协议，可继续浏览，发起呼救前需先同意'); break;
      case 'legal-again': showLegal(false); break;
      case 'jurisdiction': openJurisdiction(); break;
      case 'admin': {
        const win = window.open('admin.html', '_blank');
        if (!win) { location.href = 'admin.html'; break; }
        toast('已打开管理后台演示（新窗口）');
        break;
      }
      case 'legal-more': {
        const full = $('#legalFull');
        if (!full) break;
        const open = full.classList.toggle('show');
        el.textContent = open ? '收起完整条款' : '展开完整条款（共 7 条）';
        break;
      }
      case 'go-fleet': switchTab('fleet'); break;
      case 'vehicle': openVehicle(el.dataset.id); break;
      case 'veh-dispatch': {
        const v = findVehicle(el.dataset.id);
        if (v && v.status === 'charging') {
          toast('该车正在充电，已自动调度其他待命车辆');
          openDispatch();
        } else {
          openDispatch({ vehicleId: el.dataset.id });
        }
        break;
      }
      case 'veh-low': {
        const v = findVehicle(el.dataset.id);
        if (!v) break;
        if (v.status === 'charging') {
          v.battery = 100;
          v.status = 'patrol';
          toast(v.name + ' 已充满电，重新投入巡逻');
        } else {
          v.battery = 30;
          v.status = 'charging';
          toast(v.name + ' 电量低于 40%，已自动返航充电站');
        }
        openVehicle(v.id);
        if (state.tab === 'fleet') renderFleet();
        break;
      }
      case 'veh-voice':
        speakAlert('急救车辆已启动，请前方车辆和行人注意避让');
        startSiren();
        toast('车载语音警报已重播');
        break;
      case 'device-sim': triggerDeviceAlert(); break;
      case 'device-safe': closeDeviceAlert(); device.hr = 76; toast('已确认安全，本次心率异常已记录'); break;
      case 'device-sos': closeDeviceAlert(); device.hr = 76; openDispatch(); break;
      case 'device-test': testDeviceAlarm(); break;
      case 'device-toggle': {
        const k = el.dataset.kind;
        device[k] = !device[k];
        el.classList.toggle('is-on', device[k]);
        toast((k === 'ring' ? '响铃提示' : '震动提示') + (device[k] ? '已开启' : '已关闭'));
        break;
      }
      case 'device-threshold': {
        const arr = [110, 120, 130, 140];
        const i = arr.indexOf(device.threshold);
        device.threshold = arr[(i + 1) % arr.length];
        el.textContent = device.threshold + ' 次/分';
        toast('心率告警阈值已调整为 ' + device.threshold + ' 次/分');
        break;
      }
      case 'er-card': openEmergencyCard(); break;
      case 'volunteer': openVolunteer(); break;
      case 'vol-duty':
        volState.duty = !volState.duty;
        saveVol();
        openVolunteer();
        toast(volState.duty ? '已开启值守，附近急救任务将优先推送给你' : '已退出值守');
        break;
      case 'vol-accept': {
        const t = findTask(el.dataset.id);
        if (!t) break;
        if (!volState.duty) { toast('请先开启值守再接单'); break; }
        volState.accepted.push(t.id);
        saveVol();
        if (window.JJ_API) window.JJ_API.enqueue('volunteer.task.accepted', { taskId: t.id, place: t.place });
        openVolunteer();
        toast('已接单，请按约定时间到达并签到');
        break;
      }
      case 'vol-done': {
        const t = findTask(el.dataset.id);
        if (!t) break;
        volState.accepted = volState.accepted.filter(id => id !== t.id);
        volState.done.push(t.id);
        volState.hours = Math.round((volState.hours + t.hours) * 10) / 10;
        saveVol();
        if (window.JJ_API) window.JJ_API.enqueue('volunteer.task.completed', { taskId: t.id, place: t.place, hours: t.hours });
        openVolunteer();
        toast('任务已完成，服务时长 +' + t.hours + ' 小时');
        break;
      }
      case 'vol-training':
        toast('培训报名已提交：本月红十字急救员复训');
        break;
      case 'aed': openAed(el.dataset.id); break;
      case 'aed-inspect': inspectAed(el.dataset.id); break;
      case 'video-guide': openGuide(); break;
      case 'guide-next': nextGuideStep(); break;
      case 'close-guide': closeGuide(); break;
      case 'care-toggle': setCare(!document.body.classList.contains('care-mode')); break;
      case 'sos-accessible': openSosConfirm(); break;
      case 'sos-help': openSosHelp(); break;
      case 'sos-confirm-yes': closeSosConfirm(false); openCountdown(); break;
      case 'sos-confirm-no': closeSosConfirm(true); announce('已取消呼救'); break;
      case 'course': openCourse(el.dataset.id); break;
      case 'close-page': closePage(); break;
      case 'close-sheet': closeSheet(); break;
      case 'close-dispatch': closeDispatch(false); break;
      case 'cancel-dispatch': closeDispatch(true); break;
      case 'cancel-countdown': cancelCountdown(); break;
      case 'end-call': endCall(); break;
      case 'start-metro': startMetro(); break;
      case 'close-metro': stopMetro(); break;
      case 'toggle-metro': toggleMetro(); break;
      case 'go-map': switchTab('map'); break;
      case 'go-learn': switchTab('learn'); break;
      case 'map-filter':
        state.mapFilter = el.dataset.filter;
        renderMap();
        $('#phone').dataset.theme = 'light';
        break;
      case 'learn-cat':
        state.learnCat = el.dataset.cat;
        renderLearn();
        break;
      case 'scene': {
        const key = el.dataset.key;
        if (key === state.scenario) return;
        state.scenario = key;
        renderHome(); renderMap(); renderFleet(); renderProfile();
        $('#phone').dataset.theme = 'dark';
        toast('已切换至「' + SCENARIOS[key].label + '」场景，救援资源已更新');
        break;
      }
      case 'sync-now': syncNow(false); break;
      case 'install-app':
        if (installPrompt) {
          installPrompt.prompt();
          installPrompt.userChoice.then(() => { installPrompt = null; });
          toast('已发起安装，请在浏览器提示中确认');
        } else {
          toast('请使用浏览器菜单「添加到主屏幕」安装');
        }
        break;
      case 'toggle-offline': {
        el.classList.toggle('is-on');
        toast(el.classList.contains('is-on') ? '已开启离线急救卡，可在锁屏查看' : '已关闭离线急救卡');
        break;
      }
      case 'toggle-notify':
        el.classList.toggle('is-on');
        toast(el.classList.contains('is-on') ? '已开启守护提醒' : '已关闭守护提醒');
        break;
      case 'save-health': {
        const fields = {};
        $$('#subPage [data-field]').forEach((input) => { fields[input.dataset.field] = input.value.trim() || HEALTH_DEFAULT[input.dataset.field]; });
        Store.set(HEALTH_KEY, fields);
        toast('健康档案已保存到本机，呼救时经授权同步');
        break;
      }
      case 'download-card': toast('急救卡已保存到手机，可在锁屏快捷查看'); break;
      case 'navigate': toast('已开始导航：步行前往「' + el.dataset.name + '」'); break;
      case 'locate': toast('定位已刷新：' + s().place + ' · 误差 8 米'); break;
      case 'refresh-map': renderMap(); toast('救援资源已刷新，数据实时同步'); break;
      case 'bell': toast('暂无新的守护通知，一切正常'); break;
      case 'audio-sos': toast('语音唤醒已开启：说「救命」即可发起呼救'); break;
      case 'edit-profile': toast('演示版：个人资料编辑功能'); break;
      case 'quiz-answer': {
        const card = el.closest('.quiz-card');
        if (!card || card.dataset.answered) break;
        card.dataset.answered = '1';
        const correct = Number(card.dataset.answer);
        const pick = Number(el.dataset.index);
        $$('.quiz-opt', card).forEach((o, i) => {
          o.classList.remove('is-right', 'is-wrong');
          if (i === correct) o.classList.add('is-right');
          else if (i === pick) o.classList.add('is-wrong');
        });
        $('.quiz-result', card).classList.add('show');
        toast(pick === correct ? '回答正确，+5 学习积分' : '再想一想，正确答案已标出');
        break;
      }
      case 'finish-course': {
        const c = COURSES.find(x => x.id === el.dataset.id);
        if (c) {
          c.progress = 100;
          el.innerHTML = '<svg viewBox="0 0 24 24"><use href="#i-check"/></svg>已掌握 · 重新学习';
          renderLearn();
          toast('已完成《' + c.title + '》，获得 10 公益积分');
        }
        break;
      }
      case 'chat-send': {
        const input = $('#chatInput');
        if (input) sendChat(input.value);
        break;
      }
      case 'chat-quick': sendChat(el.dataset.text); break;
      case 'call-toggle': {
        el.classList.toggle('is-on');
        const map = { mute: '静音', speaker: '免提', keypad: '更多功能' };
        toast((el.classList.contains('is-on') ? '已开启' : '已关闭') + map[el.dataset.kind]);
        break;
      }
      case 'toast': toast(el.dataset.msg || ''); break;
      default: break;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'chatInput') sendChat(e.target.value);
  });

  function endHold() {
    if (!holdRAF) return;
    cancelAnimationFrame(holdRAF);
    holdRAF = null;
    const ring = $('.sos-progress');
    if (ring) {
      ring.classList.remove('is-on');
      ring.style.setProperty('--p', 0);
    }
    if (!holdDone) toast('长按 2 秒即可发起呼救');
  }

  document.addEventListener('keydown', (e) => {
    const confirmLayer = $('#sosConfirmLayer');
    if (e.key === 'Escape' && confirmLayer && confirmLayer.classList.contains('is-open')) {
      e.preventDefault();
      closeSosConfirm(true);
      announce('已取消呼救');
      return;
    }
    const btn = e.target.closest && e.target.closest('.sos-btn');
    if (!btn) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      openSosConfirm();
    }
  });

  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.sos-btn');
    if (!btn) return;
    e.preventDefault();
    const ring = $('.sos-progress');
    if (!ring) return;
    holdDone = false;
    holdStart = performance.now();
    ring.classList.add('is-on');
    const tick = () => {
      const p = Math.min(1, (performance.now() - holdStart) / HOLD_MS);
      ring.style.setProperty('--p', (p * 100).toFixed(1));
      if (p >= 1) {
        holdDone = true;
        holdRAF = null;
        ring.classList.remove('is-on');
        ring.style.setProperty('--p', 0);
        if (navigator.vibrate) navigator.vibrate(60);
        openCountdown();
        return;
      }
      holdRAF = requestAnimationFrame(tick);
    };
    holdRAF = requestAnimationFrame(tick);
  }, { passive: false });

  window.addEventListener('pointerup', endHold);
  window.addEventListener('pointercancel', endHold);

  /* 滚动时切换状态栏颜色 */
  ['home', 'profile'].forEach((k) => {
    const view = $('[data-view="' + k + '"]');
    view.addEventListener('scroll', () => {
      if (state.tab !== k) return;
      const head = view.querySelector(k === 'home' ? '.home-hero' : '.profile-top');
      const threshold = head ? head.offsetHeight - 54 : 200;
      $('#phone').dataset.theme = view.scrollTop > threshold ? 'light' : 'dark';
    }, { passive: true });
  });

  /* ================= 车队电量与自动充电 ================= */
  function paintFleet() {
    $$('[data-veh-bat]').forEach((el) => {
      const v = findVehicle(el.dataset.vehBat);
      if (!v) return;
      el.textContent = v.battery + '%';
      const bat = el.closest('.veh-bat');
      if (bat) {
        bat.style.setProperty('--p', v.battery);
        bat.style.setProperty('--c', batteryColor(v.battery));
        bat.classList.toggle('low', v.battery <= 40);
      }
    });
    $$('[data-veh-bigbat]').forEach((el) => {
      const v = findVehicle(el.dataset.vehBigbat);
      if (!v) return;
      el.innerHTML = v.battery + '<em>%</em>';
      const ring = el.closest('.veh-ring');
      if (ring) {
        ring.style.setProperty('--p', v.battery);
        ring.style.setProperty('--c', batteryColor(v.battery));
      }
    });
    $$('[data-veh-range]').forEach((el) => {
      const v = findVehicle(el.dataset.vehRange);
      if (!v) return;
      el.textContent = v.status === 'charging' ? '补能中' : v.range + ' km';
    });
    $$('[data-veh-charge]').forEach((el) => {
      const v = findVehicle(el.dataset.vehCharge);
      if (v) el.style.width = v.battery + '%';
    });
    $$('[data-veh-status]').forEach((el) => {
      const v = findVehicle(el.dataset.vehStatus);
      if (!v) return;
      el.textContent = vehicleStatus(v).label;
      el.className = 'veh-stat ' + vehicleStatus(v).cls;
    });
    $$('[data-veh-hero-status]').forEach((el) => {
      const v = findVehicle(el.dataset.vehHeroStatus);
      if (!v) return;
      el.textContent = vehicleStatus(v).label;
      el.className = 'veh-hero-badge ' + vehicleStatus(v).cls;
    });
    const homeBat = $('[data-home-veh-bat]');
    if (homeBat) {
      const v = homeVehicle();
      homeBat.textContent = v.battery + '%';
      homeBat.classList.toggle('low', v.battery <= 40);
      const nm = $('[data-home-veh-name]');
      if (nm) nm.textContent = v.name + ' · 车载 AED 已就位';
      const sub = $('[data-home-veh-sub]');
      if (sub) sub.textContent = vehicleStatus(v).label + ' · ' + v.zone + ' · ' + v.eta + ' 分钟可达';
    }
  }

  let fleetTick = 0;
  setInterval(() => {
    fleetTick++;
    const dispatching = $('#dispatchLayer').classList.contains('is-open');
    let changed = false, msg = '';
    allVehicles().forEach((v) => {
      if (v.status === 'charging') {
        if (v.battery < 100) {
          v.battery = Math.min(100, v.battery + 1);
          changed = true;
          if (v.battery >= 100) msg = v.name + ' 已充满电，重新投入巡逻';
        }
        if (v.battery >= 100) v.status = 'patrol';
      } else if (v.status === 'patrol' && fleetTick % 20 === 0 && !dispatching) {
        v.battery = Math.max(1, v.battery - 1);
        changed = true;
        if (v.battery <= 40) {
          v.status = 'charging';
          msg = v.name + ' 电量降至 40%，已自动返航充电站';
        }
      }
    });
    if (changed) paintFleet();
    if (msg) {
      toast(msg);
      if (state.tab === 'fleet') renderFleet();
    }
  }, 3000);

  /* ================= 初始化 ================= */
  setInterval(() => {
    if (deviceAlertOpen) return;
    device.hr = 68 + Math.floor(Math.random() * 16);
    $$('[data-live-hr]').forEach((el) => { el.textContent = device.hr; });
  }, 3000);

  document.addEventListener('pointerdown', ensureAudio, { once: true, passive: true });

  renderHome();
  renderMap();
  renderFleet();
  renderLearn();
  renderProfile();
  applyCare(careOn());
  $('#phone').dataset.theme = 'dark';
  if (!hasAgreedLegal()) showLegal(false);
  $('#view-home').scrollTop = 0;
})();
