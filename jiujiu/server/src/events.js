'use strict';
const { canPlace } = require('./middleware/auth');

const clients = new Set();

function publish(type, placeId, payload) {
  const data = JSON.stringify(payload || {});
  for (const client of clients) {
    if (!canPlace(client.user, placeId)) continue;
    try {
      client.res.write(`event: ${type}\ndata: ${data}\n\n`);
      client.res.write(`data: ${JSON.stringify({ type, ...(payload || {}) })}\n\n`);
    } catch (e) { /* 客户端已断开 */ }
  }
}

const route = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders && res.flushHeaders();

  const client = { res, user: req.user };
  clients.add(client);
  res.write(`data: ${JSON.stringify({ connected: true, at: new Date().toISOString() })}\n\n`);

  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch (e) { /* ignore */ }
  }, 25000);

  const cleanup = () => {
    clearInterval(ping);
    clients.delete(client);
  };
  req.on('close', cleanup);
  req.on('aborted', cleanup);
};

module.exports = { publish, route };
