'use strict';
const path = require('path');
const express = require('express');
const dbmod = require('./db');
const auth = require('./auth');
const appApi = require('./appApi');
const adminApi = require('./adminApi');
const bus = require('./bus');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

app.get('/healthz', async (req, res) => {
  try {
    const db = dbmod.driverInit();
    await db.query('SELECT 1 AS ok');
    res.json({ ok: true, service: 'jiu-server', version: '4.1.0', database: db.kind, time: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false, service: 'jiu-server', error: e.message });
  }
});

/* 后台静态资源 */
app.use('/admin', express.static(path.join(PUBLIC_DIR, 'admin'), {
  index: 'index.html',
  maxAge: '1h',
  setHeaders: (res, filePath) => {
    if (/index\.html$/.test(filePath)) res.setHeader('Cache-Control', 'no-store');
  }
}));
app.get('/admin', (req, res) => res.redirect('/admin/'));

/* App 静态资源（Expo 原生工程导出的 Web 版） */
app.use('/app', express.static(path.join(PUBLIC_DIR, 'app'), {
  index: 'index.html',
  maxAge: '1h',
  setHeaders: (res, filePath) => {
    if (/index\.html$|sw\.js$|manifest\.json$/.test(filePath)) res.setHeader('Cache-Control', 'no-store');
  }
}));
app.get('/app', (req, res) => res.redirect('/app/'));
app.get('/app/*', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(PUBLIC_DIR, 'app', 'index.html'));
});

app.post('/device-ingest', (req, res) => res.redirect(307, '/api/v1/device-ingest'));

/* 后台 API */
app.use('/api/v1/admin', adminApi);
/* App API */
app.use('/api/v1', appApi);

/* SSE 实时推送 */
app.get('/api/v1/events', async (req, res) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(401).end();
    const db = dbmod.driverInit();
    const rows = await db.query('SELECT user_id FROM auth_tokens WHERE token = ?', [token]);
    if (!rows.length) return res.status(401).end();
    const user = await auth.loadUser(rows[0].user_id);
    if (!user || !user.permissions.length) return res.status(403).end();
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write(': connected\n\n');
    const send = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data || {})}\n\n`);
    };
    const events = ['incident.updated', 'vehicle.updated', 'task.updated', 'aed.updated', 'device.updated'];
    const listeners = events.map((evt) => {
      const fn = (data) => send(evt, data);
      bus.on(evt, fn);
      return [evt, fn];
    });
    const timer = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => {
      clearInterval(timer);
      listeners.forEach(([evt, fn]) => bus.removeListener(evt, fn));
      try { res.end(); } catch (e) { /* ignore */ }
    });
  } catch (e) {
    try { res.status(500).end(); } catch (e2) { /* ignore */ }
  }
});

/* 根路径 */
app.get('/', (req, res) => {
  res.type('html').send(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>智护方舟 · 急救互助平台</title>
<style>
  :root{color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(1200px 600px at 20% 0%,#2a1a1c,#0b0f16 60%);color:#E9EEF6;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}
  .box{width:min(560px,90vw)}
  h1{margin:0 0 6px;font-size:30px;letter-spacing:2px}
  p{color:#8B97AA;line-height:1.8;margin:0 0 22px}
  .links{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  a{display:block;padding:18px 20px;border-radius:16px;text-decoration:none;color:#fff;background:#151C27;border:1px solid #263244;transition:.2s}
  a:hover{border-color:#F04438;transform:translateY(-2px)}
  a b{display:block;font-size:16px;margin-bottom:4px}
  a span{color:#8B97AA;font-size:12px}
  .dot{width:8px;height:8px;border-radius:50%;background:#2BB86D;display:inline-block;margin-right:8px}
</style></head><body><div class="box">
  <h1>智护方舟</h1>
  <p><span class="dot"></span>急救互助平台已就绪 · 服务端 V4</p>
  <div class="links">
    <a href="/app/"><b>居民端 App</b><span>呼救 · 地图 · 学习 · 健康档案</span></a>
    <a href="/admin/"><b>管理后台</b><span>调度 · 车辆 · AED · 设备 · 设置</span></a>
  </div>
</div></body></html>`);
});

/* 404 与错误处理 */
app.use('/api', (req, res) => res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '接口不存在' }));
app.use((req, res) => res.status(404).type('text').send('Not Found'));
app.use((err, req, res, next) => {
  console.error('[error]', req.method, req.originalUrl, err && err.stack ? err.stack : err);
  if (res.headersSent) return next(err);
  res.status(500).json({ ok: false, code: 'SERVER_ERROR', message: '服务器处理失败，请稍后重试' });
});

async function start() {
  await dbmod.init();
  const port = Number(process.env.PORT || 8000);
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[jiu] listening on :${port} (${process.env.DATABASE_URL ? 'postgres' : 'sqlite'})`);
  });
  const shutdown = async (sig) => {
    console.log(`[jiu] ${sig} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((e) => {
  console.error('[jiu] 启动失败', e);
  process.exit(1);
});
