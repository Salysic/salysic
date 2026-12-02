/* 轻量 DOM 回归测试（jsdom）。运行：npm test */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const dir = path.resolve(__dirname, '..');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail) => {
  results.push((ok ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
  return ok;
};

function makeApp() {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="styles.css" />', '')
    .replace('<script src="data.js"></script>', '')
    .replace('<script src="api.js"></script>', '')
    .replace('<script src="app.js"></script>', '');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const { window } = dom;
  window.eval(fs.readFileSync(path.join(dir, 'data.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(dir, 'api.js'), 'utf8'));
  window.eval(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'));
  return { window, document: window.document, errors };
}

function makeAdmin() {
  const html = fs.readFileSync(path.join(dir, 'admin.html'), 'utf8');
  const inline = html.match(/<script>\n([\s\S]*)<\/script>/)[1];
  const stripped = html
    .replace('<script src="data.js"></script>', '')
    .replace(/<script>\n[\s\S]*<\/script>/, '');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = new JSDOM(stripped, { url: 'http://localhost/admin.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const { window } = dom;
  window.eval(fs.readFileSync(path.join(dir, 'data.js'), 'utf8'));
  window.eval(inline);
  return { window, document: window.document, errors };
}

async function testApp() {
  const { window, document, errors } = makeApp();
  const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  const key = (el, k) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const txt = (sel) => (document.querySelector(sel) ? document.querySelector(sel).textContent.replace(/\s+/g, ' ').trim() : '');
  await wait(160);

  check('首启协议 v1.1', document.querySelector('#legalLayer').classList.contains('is-open') && txt('#legalLayer').includes('v1.1'));
  click(document.querySelector('[data-action="legal-agree"]'));
  await wait(80);
  const legal = JSON.parse(window.localStorage.getItem('jn_legal_v2'));
  check('协议记录版本与时间', legal.version === '1.1' && !!legal.ts && Array.isArray(legal.scope));

  check('首页已接入共享数据', txt('#view-home').includes('塔元庄村'));
  check('首页有志愿者入口', !!document.querySelector('[data-action="volunteer"]'));

  // 志愿者：值守 → 接单 → 完成
  click(document.querySelector('[data-action="volunteer"]'));
  await wait(140);
  check('志愿者中心渲染', txt('#subPage').includes('志愿者中心') && txt('#subPage').includes('待接任务'));
  click(document.querySelector('[data-action="vol-duty"]'));
  await wait(140);
  check('值守已开启', window.localStorage.getItem('jn_vol_v1').includes('"duty":true'));
  const beforeHours = JSON.parse(window.localStorage.getItem('jn_vol_v1')).hours;
  click(document.querySelector('[data-action="vol-accept"]'));
  await wait(140);
  check('接单成功', txt('#subPage').includes('完成签到'));
  click(document.querySelector('[data-action="vol-done"]'));
  await wait(140);
  const vol = JSON.parse(window.localStorage.getItem('jn_vol_v1'));
  check('完成服务累计时长', vol.done.length === 1 && vol.hours > beforeHours, beforeHours + ' -> ' + vol.hours);
  click(document.querySelector('[data-action="close-page"]'));
  await wait(420);

  // AED 详情与巡检
  click(document.querySelector('.tab[data-tab="map"]'));
  await wait(140);
  const aedCard = document.querySelector('[data-action="aed"]');
  check('地图 AED 可点击', !!aedCard);
  click(aedCard);
  await wait(140);
  check('AED 详情页', txt('#subPage').includes('AED 设备') && txt('#subPage').includes('最近巡检'));
  click(document.querySelector('[data-action="aed-inspect"]'));
  await wait(140);
  check('巡检记录已保存', Object.keys(JSON.parse(window.localStorage.getItem('jn_aed_v1') || '{}')).length === 1);
  click(document.querySelector('[data-action="close-page"]'));
  await wait(420);

  // 视频急救指导：从无障碍呼救进入调度，再接入指导
  click(document.querySelector('.tab[data-tab="home"]'));
  await wait(120);
  click(document.querySelector('.sos-alt'));
  await wait(120);
  click(document.querySelector('[data-action="sos-confirm-yes"]'));
  await wait(5400);
  check('调度页已打开', document.querySelector('#dispatchLayer').classList.contains('is-open'));
  click(document.querySelector('[data-action="video-guide"]'));
  await wait(180);
  check('视频指导已接通', document.querySelector('#guideLayer').classList.contains('is-open') && txt('#guideStep').includes('确认现场安全'));
  click(document.querySelector('[data-action="guide-next"]'));
  await wait(80);
  check('指导步骤可推进', txt('#guideStep').includes('判断意识与呼吸'));
  click(document.querySelector('[data-action="close-guide"]'));
  await wait(360);
  check('可结束视频指导', !document.querySelector('#guideLayer').classList.contains('is-open'));
  click(document.querySelector('[data-action="close-dispatch"]'));
  await wait(420);

  // 离线队列：协议 + 接单 + 完成 + 巡检
  const pending = window.JJ_API.pending();
  check('写操作进入离线队列', pending >= 3, 'pending=' + pending);
  click(document.querySelector('.tab[data-tab="profile"]'));
  await wait(120);
  check('我的页展示待同步', txt('#view-profile').includes('待同步'));
  let noBackend = '';
  await window.JJ_API.request('/consent').catch((e) => { noBackend = e.code; });
  check('无后端时不伪造请求成功', noBackend === 'NO_BACKEND');
  click(document.querySelector('[data-action="sync-now"]'));
  await wait(80);
  check('同步按钮给出演示提示', document.querySelector('#toast').textContent.includes('接入后端后自动上传'));

  // 键盘呼救仍可用
  const sos = document.querySelector('.sos-btn');
  sos.focus();
  key(sos, 'Enter');
  await wait(120);
  check('键盘呼救入口', document.querySelector('#sosConfirmLayer').classList.contains('is-open'));
  key(document.body, 'Escape');

  await wait(100);
  check('App 无运行时错误', errors.length === 0, errors.join(' ;; ').slice(0, 300));
  window.close();
}

async function testAdmin() {
  const { window, document, errors } = makeAdmin();
  const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  await wait(200);
  check('后台身份选择', !!document.querySelector('#loginGate'));
  click(document.querySelector('[data-login="platform"]'));
  await wait(80);
  check('志愿者管理面板', document.querySelectorAll('#volTable tr').length === 9);
  check('AED 管理面板', document.querySelectorAll('#aedTable tr').length === 6);

  const approve = document.querySelector('[data-vol-approve]');
  check('待审核志愿者可审核', !!approve);
  click(approve);
  check('审核后状态更新', document.querySelector('#volTable').textContent.includes('已认证'));

  const inspect = document.querySelector('[data-aed-check]');
  click(inspect);
  check('后台巡检记录更新', document.querySelector('#aedTable').textContent.includes('正常'));

  const sel = document.querySelector('#roleSelect');
  sel.value = 'region';
  sel.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait(100);
  check('区域角色数据隔离', document.querySelectorAll('#volTable tr').length === 3 && document.querySelectorAll('#aedTable tr').length === 2);

  sel.value = 'dispatcher';
  sel.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait(100);
  check('调度员不可审核', document.querySelector('[data-vol-approve]') && document.querySelector('[data-vol-approve]').disabled === true);

  check('后台无运行时错误', errors.length === 0, errors.join(' ;; ').slice(0, 300));
  window.close();
}

(async () => {
  await testApp();
  await testAdmin();
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  console.log('\nSUMMARY: ' + (results.length - failed) + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
