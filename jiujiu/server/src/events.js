'use strict';
const { canPlace } = require('./middleware/auth');

const clients = new Set();
let seq = 0;

function add(req, res, user) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write('retry: 3000\n\n');
  const client = { res, user };
  clients.add(client);
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { /* ignore */ } }, 25000);
  req.on('close', () => { clearInterval(ping); clients.delete(client); });
}

function publish(type, placeId, payload) {
  seq += 1;
  const frame = `id: ${seq}\nevent: ${type}\ndata: ${JSON.stringify(Object.assign({ type, at: new Date().toISOString() }, payload || {}))}\n\n`;
  clients.forEach((c) => {
    if (!placeId || canPlace(c.user, placeId)) {
      try { c.res.write(frame); } catch (e) { clients.delete(c); }
    }
  });
}

function route(req, res) {
  add(req, res, req.user);
}

module.exports = { route, publish, clientCount: () => clients.size };
