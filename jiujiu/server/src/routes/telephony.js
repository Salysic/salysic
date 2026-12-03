'use strict';
/* 云通信回调：接收运营商/云通信平台的通话状态与录音地址。
 * 使用配置中的 callbackToken 校验，回调地址：/api/v1/webhooks/telephony/aliyun?token=xxx */
const crypto = require('crypto');
const express = require('express');
const db = require('../db');
const telephony = require('../telephony');

const router = express.Router();

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  if (!x.length || x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

router.post('/webhooks/telephony/:provider', (req, res) => {
  const cfg = telephony.getConfig();
  if (!cfg.callbackToken) {
    return res.status(503).json({ ok: false, code: 'CALLBACK_DISABLED', message: '未配置云通信回调密钥' });
  }
  if (!safeEqual(req.query.token || '', cfg.callbackToken)) {
    return res.status(401).json({ ok: false, code: 'INVALID_CALLBACK_TOKEN', message: '回调校验失败' });
  }
  const b = req.body || {};
  const ref = b.subsId || b.SubId || b.callId || b.CallId || b.providerRef || '';
  const sessionId = b.callSessionId || b.sessionId || '';
  const row = sessionId
    ? db.get().prepare('SELECT * FROM call_sessions WHERE id = ?').get(sessionId)
    : (ref ? db.get().prepare('SELECT * FROM call_sessions WHERE provider_ref = ? ORDER BY created_at DESC LIMIT 1').get(ref) : null);
  if (!row) return res.status(404).json({ ok: false, code: 'CALL_NOT_FOUND', message: '呼叫记录不存在' });

  const status = String(b.status || b.Status || 'completed').slice(0, 32);
  const recordingUrl = b.recordingUrl || b.RecordingUrl || b.recordUrl || null;
  db.get().prepare('UPDATE call_sessions SET status = ?, recording_url = COALESCE(?, recording_url), ended_at = ? WHERE id = ?')
    .run(status, recordingUrl, new Date().toISOString(), row.id);
  const seq = db.get().prepare('SELECT COALESCE(MAX(seq),0)+1 AS n FROM dispatch_events WHERE incident_id = ?').get(row.incident_id).n;
  db.get().prepare('INSERT INTO dispatch_events (id,incident_id,seq,type,actor_id,payload_json,created_at) VALUES (?,?,?,?,?,?,?)')
    .run('evt_' + crypto.randomBytes(8).toString('hex'), row.incident_id, seq, 'call_status', null,
      JSON.stringify({ status, recordingUrl: recordingUrl || undefined }), new Date().toISOString());
  res.json({ ok: true, data: { callId: row.id, status } });
});

module.exports = router;
