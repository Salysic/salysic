'use strict';
const path = require('path');
const express = require('express');
const db = require('./db');
const events = require('./events');
const security = require('./security');
const { authRequired } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const { router: incidentRoutes } = require('./routes/incidents');
const resourceRoutes = require('./routes/resources');
const syncRoutes = require('./routes/sync');
const notificationRoutes = require('./routes/notifications');
const learningRoutes = require('./routes/learning');
const rescuerRoutes = require('./routes/rescuer');
const telephonyRoutes = require('./routes/telephony');
const deviceRoutes = require('./routes/devices');
const alerts = require('./alerts');
const adminRoutes = require('./routes/admin');

async function createApp() {
  await db.init();
  security.seed();
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Request-Id', 'req_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Idempotency-Key, If-Match');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/healthz', (req, res) => res.json({ ok: true, service: 'jiujiu-api', database: process.env.DATABASE_URL ? 'postgres' : 'sqlite', time: new Date().toISOString() }));

  const api = express.Router();
  api.use(authRoutes);
  api.use(profileRoutes);
  api.use(incidentRoutes);
  api.use(resourceRoutes);
  api.use(syncRoutes);
  api.use(notificationRoutes);
  api.use(learningRoutes);
  api.use(rescuerRoutes);
  api.use(telephonyRoutes);
  api.use(deviceRoutes);
  api.use('/admin', adminRoutes);
  api.get('/events', authRequired, events.route);
  app.use('/api/v1', api);

  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir, { extensions: ['html'] }));
  app.get('/', (req, res) => res.redirect('/admin/'));
  // 移动端 H5（Expo Web 单页应用）深链接回退
  app.get(['/app', '/app/*'], (req, res) => res.sendFile(path.join(publicDir, 'app', 'index.html')));
  app.use((req, res) => res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '接口或页面不存在' }));
  app.use((err, req, res, next) => {
    console.error('[api-error]', err && err.stack ? err.stack : err);
    if (res.headersSent) return next(err);
    res.status(500).json({ ok: false, code: 'INTERNAL', message: '服务暂时不可用' });
  });
  alerts.startSweeper();
  return app;
}

module.exports = { createApp };
