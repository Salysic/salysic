'use strict';
const express = require('express');
const db = require('../db');
const { authRequired, requireRole, canPlace, audit, id, now, idempotency } = require('../middleware/auth');
const events = require('../events');
const notify = require('../notify');
const alerts = require('../alerts');
const security = require('../security');
const telephony = require('../telephony');

const router = express.Router();

const ADMIN_ROLES = ['platform_admin', 'region_admin', 'org_admin', 'dispatcher'];

/* 当前用户对事件的访问角色：reporter / admin / volunteer / null */
function incidentAccess(user, row) {
  if (row.reporter_id === user.id) return 'reporter';
  const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r.role));
  if (isAdmin && canPlace(user, row.place_id)) return 'admin';
  const vol = db.get().prepare('SELECT id FROM volunteers WHERE user_id = ? AND place_id = ?').get(user.id, row.place_id);
  return vol ? 'volunteer' : null;
}

function haversine(a, b, c, d) {
  if ([a, b, c, d].some((v) => typeof v !== 'number')) return 999;
  const R = 6371;
  const dLat = (c - a) * Math.PI / 180;
  const dLng = (d - b) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function incidentView(row) {
  const dispatch = db.get().prepare('SELECT d.*, v.name AS vehicle_name, v.battery AS vehicle_battery, v.supplies_json FROM dispatches d LEFT JOIN vehicles v ON v.id = d.vehicle_id WHERE d.incident_id = ? ORDER BY d.created_at DESC LIMIT 1').get(row.id);
  const volunteer = dispatch && dispatch.volunteer_id
    ? db.get().prepare('SELECT v.id,v.level,u.name FROM volunteers v JOIN users u ON u.id = v.user_id WHERE v.id = ?').get(dispatch.volunteer_id)
    : null;
  const timeline = db.get().prepare('SELECT * FROM dispatch_events WHERE incident_id = ? ORDER BY seq ASC').all(row.id);
  const place = db.get().prepare('SELECT name FROM places WHERE id = ?').get(row.place_id);
  const responder = row.responder_id
    ? db.get().prepare('SELECT id, name FROM users WHERE id = ?').get(row.responder_id)
    : null;
  const calls = db.get().prepare(`SELECT c.*, u.name AS caller_name FROM call_sessions c
    LEFT JOIN users u ON u.id = c.caller_id WHERE c.incident_id = ? ORDER BY c.created_at DESC`).all(row.id);
  return {
    id: row.id, publicNo: row.public_no, source: row.source, placeId: row.place_id, reporterId: row.reporter_id,
    place: place ? place.name : '', status: row.status,
    location: { lat: row.lat, lng: row.lng, accuracy: row.accuracy_m },
    symptoms: JSON.parse(row.symptoms_json || '[]'),
    contact: { name: row.contact_name, phone: row.contact_phone },
    createdAt: row.created_at, dispatchedAt: row.dispatched_at, arrivedAt: row.arrived_at, closedAt: row.closed_at,
    version: row.version,
    dispatch: dispatch ? {
      id: dispatch.id, status: dispatch.status, etaMinutes: dispatch.eta_minutes,
      vehicle: dispatch.vehicle_id ? { id: dispatch.vehicle_id, name: dispatch.vehicle_name, battery: dispatch.vehicle_battery, supplies: JSON.parse(dispatch.supplies_json || '{}') } : null,
      volunteer: volunteer ? { id: volunteer.id, name: volunteer.name, level: volunteer.level } : null
    } : null,
    timeline: timeline.map((t) => ({ seq: t.seq, type: t.type, at: t.created_at, payload: JSON.parse(t.payload_json || '{}') })),
    responses: alerts.responsesOf(row.id).map((r) => ({ userId: r.user_id, name: r.name, kind: r.kind, at: r.created_at })),
    declines: alerts.declinesOf(row.id).map((d) => ({ userId: d.user_id, name: d.name, reason: d.reason, at: d.created_at })),
    responder: responder ? { id: responder.id, name: responder.name } : null,
    responderAt: row.responder_at || null,
    calls: calls.map((c) => ({
      id: c.id, callerName: c.caller_name || '', calleeName: c.callee_name || '',
      purpose: c.purpose || '', status: c.status, mode: c.mode || 'system',
      virtualNumber: c.virtual_number || null, at: c.created_at
    }))
  };
}

function addEvent(incidentId, type, actorId, payload) {
  const seq = (db.get().prepare('SELECT COALESCE(MAX(seq),0)+1 AS n FROM dispatch_events WHERE incident_id = ?').get(incidentId).n);
  db.get().prepare('INSERT INTO dispatch_events (id,incident_id,seq,type,actor_id,payload_json,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id('evt'), incidentId, seq, type, actorId || null, JSON.stringify(payload || {}), now());
  return seq;
}

function pickVehicle(placeId, lat, lng) {
  const pool = db.get().prepare("SELECT * FROM vehicles WHERE place_id = ? AND battery > 40 AND status IN ('patrol','idle')").all(placeId);
  const candidates = pool.map((v) => ({
    v, dist: haversine(lat, lng, v.lat, v.lng)
  })).sort((a, b) => a.dist - b.dist);
  return candidates.length ? candidates[0] : null;
}

function pickVolunteer(placeId) {
  return db.get().prepare("SELECT * FROM volunteers WHERE place_id = ? AND duty = 1 AND pending = 0 AND status = 'online' ORDER BY hours_total DESC LIMIT 1").get(placeId);
}

function dispatchIncident(incident, actorId, forcedVehicleId) {
  let chosen = null;
  if (forcedVehicleId) {
    const v = db.get().prepare('SELECT * FROM vehicles WHERE id = ?').get(forcedVehicleId);
    if (!v) return { error: { status: 404, code: 'VEHICLE_NOT_FOUND', message: '车辆不存在' } };
    if (v.battery <= 40) return { error: { status: 409, code: 'VEHICLE_LOW_BATTERY', message: '车辆电量低于 40%，不能派车' } };
    if (v.status === 'charging') return { error: { status: 409, code: 'VEHICLE_CHARGING', message: '车辆正在充电，不能派车' } };
    chosen = { v, dist: haversine(incident.lat, incident.lng, v.lat, v.lng) };
  } else {
    chosen = pickVehicle(incident.place_id, incident.lat, incident.lng);
  }
  if (!chosen) return { error: { status: 409, code: 'NO_VEHICLE_AVAILABLE', message: '当前无可用急救车，已通知属地志愿者' } };

  const eta = Math.max(1, Math.min(10, Math.round(chosen.dist / 0.5)));
  const vol = pickVolunteer(incident.place_id);
  const dispatchId = id('dsp');
  db.get().prepare('INSERT INTO dispatches (id,incident_id,vehicle_id,volunteer_id,status,eta_minutes,accepted_at,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(dispatchId, incident.id, chosen.v.id, vol ? vol.id : null, 'enroute', eta, now(), now());
  db.get().prepare("UPDATE vehicles SET status = 'dispatching', eta_minutes = ?, updated_at = ? WHERE id = ?").run(eta, now(), chosen.v.id);
  db.get().prepare("UPDATE incidents SET status = 'dispatched', dispatched_at = ?, version = version + 1 WHERE id = ?").run(now(), incident.id);
  db.get().prepare('INSERT INTO vehicle_commands (id,vehicle_id,incident_id,command,status,actor_id,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id('cmd'), chosen.v.id, incident.id, 'dispatch', 'accepted', actorId || null, now());
  addEvent(incident.id, 'dispatched', actorId, { vehicle: chosen.v.name, eta, volunteer: vol ? vol.id : null });
  const updated = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(incident.id);
  events.publish('incident.updated', incident.place_id, { incident: incidentView(updated) });
  events.publish('vehicle.updated', incident.place_id, { vehicleId: chosen.v.id, status: 'dispatching' });
  return { dispatchId, vehicle: chosen.v, eta, volunteer: vol || null };
}

router.post('/incidents', authRequired, idempotency, (req, res) => {
  const b = req.body || {};
  const placeId = b.placeId || b.place_id || 'p-ty';
  if (!canPlace(req.user, placeId)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权在该辖区呼救' });
  const place = db.get().prepare('SELECT * FROM places WHERE id = ?').get(placeId);
  if (!place) return res.status(400).json({ ok: false, code: 'VALIDATION_FAILED', message: '辖区不存在' });
  const lat = typeof b.lat === 'number' ? b.lat : (place.center_lat || 0);
  const lng = typeof b.lng === 'number' ? b.lng : (place.center_lng || 0);
  const incidentId = id('inc');
  const publicNo = 'JJ' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 9000) + 1000);
  db.get().prepare(`INSERT INTO incidents (id,public_no,source,reporter_id,place_id,lat,lng,accuracy_m,symptoms_json,contact_name,contact_phone,status,consent_version,version,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(incidentId, publicNo, b.source || 'app_sos', req.user.id, placeId, lat, lng, b.accuracy || null,
      JSON.stringify(b.symptoms || []), b.contactName || req.user.name, b.contactPhone || req.user.phone, 'created', b.consentVersion || null, 1, now());
  const incident = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId);
  addEvent(incidentId, 'created', req.user.id, { source: b.source || 'app_sos' });
  const result = dispatchIncident(incident, req.user.id, null);
  audit(req.user.id, 'incident.create', 'incident', incidentId, placeId, { publicNo });
  const view = incidentView(db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(incidentId));
  // 分级通知：500 米内救护员 + 辖区管理员，15 秒无人响应自动扩大到 2000 米
  alerts.onIncidentCreated(incident);
  notify.notifyUsers([req.user.id], {
    type: 'incident.dispatched', level: 'info',
    title: result.error ? '呼救已受理，正在协调车辆' : '急救车已派出',
    body: result.error ? '当前无可用急救车，已通知属地志愿者协助。' : (result.vehicle.name + ' 预计 ' + result.eta + ' 分钟到达。'),
    entityType: 'incident', entityId: incidentId, placeId
  });
  if (result.volunteer) {
    const vu = db.get().prepare('SELECT user_id FROM volunteers WHERE id = ?').get(result.volunteer.id);
    if (vu) {
      notify.notifyUsers([vu.user_id], {
        type: 'dispatch.assigned', level: 'critical', title: '邻里急救协助请求',
        body: '请前往 ' + place.name + ' 协助处置事件 ' + publicNo,
        entityType: 'incident', entityId: incidentId, placeId
      });
    }
  }
  if (result.error) {
    return res.status(202).json({ ok: true, data: { incident: view, warning: result.error } });
  }
  res.status(201).json({ ok: true, data: { incident: view, dispatch: view.dispatch } });
});

router.get('/incidents', authRequired, (req, res) => {
  const isAdmin = req.user.roles.some((r) => ADMIN_ROLES.includes(r.role));
  const mine = req.query.mine === '1' || !isAdmin;
  const rows = mine
    ? db.get().prepare('SELECT * FROM incidents WHERE reporter_id = ? ORDER BY created_at DESC LIMIT 50').all(req.user.id)
    : db.get().prepare('SELECT * FROM incidents ORDER BY created_at DESC LIMIT 100').all().filter((r) => canPlace(req.user, r.place_id));
  res.json({ ok: true, data: { items: rows.map(incidentView) } });
});

/* 救护员端：附近进行中的求助（含距离、响应状态），用于值守页实时接警。 */
router.get('/incidents/nearby', authRequired, (req, res) => {
  const vol = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ?').get(req.user.id);
  if (!vol) return res.status(403).json({ ok: false, code: 'NOT_VOLUNTEER', message: '仅救护员可查看附近求助' });
  const rows = db.get().prepare("SELECT * FROM incidents WHERE status IN ('created','dispatched','enroute','arrived') ORDER BY created_at DESC LIMIT 50").all();
  const items = rows.filter((r) => {
    if (r.place_id === vol.place_id) return true;
    if (alerts.validCoord(vol.lat, vol.lng) && alerts.validCoord(r.lat, r.lng)) {
      return alerts.haversineKm(r.lat, r.lng, vol.lat, vol.lng) * 1000 <= 2000;
    }
    return false;
  }).map((r) => {
    const responses = alerts.responsesOf(r.id);
    const declines = alerts.declinesOf(r.id);
    const primary = r.responder_id ? db.get().prepare('SELECT name FROM users WHERE id = ?').get(r.responder_id) : null;
    const distance = alerts.validCoord(vol.lat, vol.lng) && alerts.validCoord(r.lat, r.lng)
      ? Math.round(alerts.haversineKm(r.lat, r.lng, vol.lat, vol.lng) * 1000)
      : null;
    return {
      id: r.id, publicNo: r.public_no, placeId: r.place_id, place: db.get().prepare('SELECT name FROM places WHERE id=?').get(r.place_id)?.name || '',
      status: r.status, symptoms: JSON.parse(r.symptoms_json || '[]'), createdAt: r.created_at,
      location: { lat: r.lat, lng: r.lng }, distanceMeters: distance,
      responsesCount: responses.length, respondedByMe: responses.some((x) => x.user_id === req.user.id),
      declinedByMe: declines.some((x) => x.user_id === req.user.id),
      primaryResponder: primary ? primary.name : null
    };
  });
  res.json({ ok: true, data: { items, duty: !!vol.duty } });
});

router.get('/incidents/:id', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const isAdmin = req.user.roles.some((r) => ADMIN_ROLES.includes(r.role));
  const responder = db.get().prepare('SELECT id FROM volunteers WHERE user_id = ? AND place_id = ?').get(req.user.id, row.place_id);
  if (row.reporter_id !== req.user.id && !(isAdmin && canPlace(req.user, row.place_id)) && !responder) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该事件' });
  }
  res.json({ ok: true, data: incidentView(row) });
});

/* 救护员/管理员响应求助；15 秒无人响应升级任务会因响应而终止。 */
router.post('/incidents/:id/respond', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const isAdmin = req.user.roles.some((r) => ADMIN_ROLES.includes(r.role)) && canPlace(req.user, row.place_id);
  const vol = db.get().prepare('SELECT * FROM volunteers WHERE user_id = ? AND place_id = ?').get(req.user.id, row.place_id);
  if (!isAdmin && !vol) return res.status(403).json({ ok: false, code: 'NOT_RESPONDER', message: '仅事发辖区救护员或管理员可响应' });
  if (['closed', 'cancelled'].includes(row.status)) {
    return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '事件已结束' });
  }
  const isNew = alerts.recordResponse(row.id, req.user, isAdmin ? 'admin' : 'volunteer', (req.body || {}).note || '');
  if (isNew) {
    addEvent(row.id, 'responded', req.user.id, { name: req.user.name, kind: isAdmin ? 'admin' : 'volunteer' });
    notify.notifyUsers([row.reporter_id], {
      type: 'incident.responded', level: 'success', title: '已有人响应求助',
      body: (isAdmin ? '辖区管理员' : '附近救护员') + ' ' + req.user.name + ' 已响应事件 ' + row.public_no + '，正在赶来。',
      entityType: 'incident', entityId: row.id, placeId: row.place_id
    });
    events.publish('incident.updated', row.place_id, { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
    audit(req.user.id, 'incident.respond', 'incident', row.id, row.place_id, { kind: isAdmin ? 'admin' : 'volunteer' });
  }
  res.json({ ok: true, data: { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)), responded: true } });
});

/* 救护员反馈无法前往：不影响 15 秒升级逻辑，但会告知辖区管理员。 */
router.post('/incidents/:id/decline', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const role = incidentAccess(req.user, row);
  if (!role || role === 'reporter') {
    return res.status(403).json({ ok: false, code: 'NOT_RESPONDER', message: '仅救护员或管理员可反馈' });
  }
  if (['closed', 'cancelled'].includes(row.status)) {
    return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '事件已结束' });
  }
  const reason = (req.body || {}).reason || '';
  const ok = alerts.recordDecline(row.id, req.user, reason);
  if (ok) audit(req.user.id, 'incident.decline', 'incident', row.id, row.place_id, { reason });
  res.json({ ok: true, data: { declined: true, already: !ok } });
});

/* 一键通话：返回本次事件可呼叫的联系人（按身份区分）。 */
router.get('/incidents/:id/call-targets', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const role = incidentAccess(req.user, row);
  if (!role) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权查看该事件' });
  const items = [];
  const push = (targetRole, label, user) => {
    if (!user || !user.phone) return;
    if (items.some((x) => x.phone === user.phone)) return;
    items.push({ role: targetRole, label, name: user.name, phone: user.phone, userId: user.id || null });
  };
  if (role === 'reporter') {
    if (row.responder_id) {
      const r = db.get().prepare('SELECT id,name,phone FROM users WHERE id = ?').get(row.responder_id);
      push('responder', '响应救护员', r);
    }
    const vols = alerts.responsesOf(row.id)
      .filter((r) => r.user_id !== row.responder_id)
      .map((r) => db.get().prepare('SELECT id,name,phone FROM users WHERE id = ?').get(r.user_id))
      .filter(Boolean);
    vols.slice(0, 1).forEach((v) => push('responder', '响应救护员', v));
    try {
      security.usersWithPermission(req.user, ['incident.dispatch'])
        .filter((u) => notify.placeVisible(u, row.place_id) && u.phone)
        .slice(0, 3)
        .forEach((u) => push('admin', '辖区管理员', u));
    } catch (e) { /* ignore */ }
  } else {
    push('reporter', '求救者', { id: row.reporter_id, name: row.contact_name || '求救者', phone: row.contact_phone });
    if (row.responder_id && row.responder_id !== req.user.id) {
      const r = db.get().prepare('SELECT id,name,phone FROM users WHERE id = ?').get(row.responder_id);
      push('responder', '首位响应人', r);
    }
  }
  res.json({ ok: true, data: { items, telephony: telephony.status() } });
});

/* 一键通话：记录呼叫并发起通知，客户端随后拉起系统拨号。 */
router.post('/incidents/:id/call', authRequired, async (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const role = incidentAccess(req.user, row);
  if (!role) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权呼叫该事件联系人' });
  const b = req.body || {};
  let calleeId = b.toUserId || null;
  let name = '';
  let phone = '';
  if (!calleeId || calleeId === row.reporter_id) {
    calleeId = row.reporter_id;
    name = row.contact_name || '求救者';
    phone = row.contact_phone;
  } else {
    const u = db.get().prepare('SELECT id,name,phone FROM users WHERE id = ?').get(calleeId);
    if (!u) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '联系人不存在' });
    name = u.name;
    phone = u.phone;
  }
  const cleanPhone = String(phone || '').replace(/[^\d+]/g, '');
  if (!cleanPhone) return res.status(400).json({ ok: false, code: 'NO_PHONE', message: '对方未登记联系电话' });
  const purpose = String(b.purpose || (role === 'reporter' ? '呼救者联系救援' : '救援人员联系求救者')).slice(0, 60);
  // 云通信优先：配置隐私号后返回虚拟号，双方真实号码不暴露；失败自动回退直拨
  const placed = await telephony.placeCall({ callerPhone: String(req.user.phone || '').replace(/[^\d+]/g, ''), calleePhone: cleanPhone });
  const callId = id('call');
  db.get().prepare(`INSERT INTO call_sessions
    (id,incident_id,caller_id,callee_id,callee_name,callee_phone,purpose,status,provider,provider_ref,virtual_number,mode,recording,expires_at,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(callId, row.id, req.user.id, calleeId, name, cleanPhone, purpose, placed.fallback ? 'fallback' : 'dialed',
      placed.provider, placed.providerRef || null, placed.virtualNumber || null, placed.mode, placed.recording ? 1 : 0,
      placed.expiresAt || null, now());
  addEvent(row.id, 'call', req.user.id, { from: req.user.name, to: name, phone: placed.phone, purpose, mode: placed.mode });
  if (calleeId && calleeId !== req.user.id) {
    notify.notifyUsers([calleeId], {
      type: 'incident.call', level: 'critical', title: '来电提醒',
      body: req.user.name + ' 正在通过平台呼叫你（事件 ' + row.public_no + '），请留意来电。',
      entityType: 'incident', entityId: row.id, placeId: row.place_id
    });
  }
  events.publish('incident.call', row.place_id, { incidentId: row.id, caller: req.user.name, callee: name });
  audit(req.user.id, 'incident.call', 'incident', row.id, row.place_id, { calleeId, purpose });
  res.status(201).json({
    ok: true,
    data: {
      id: callId, name, phone: placed.phone, telUrl: placed.telUrl,
      mode: placed.mode, provider: placed.provider, virtualNumber: placed.virtualNumber || null,
      expiresAt: placed.expiresAt || null, recording: !!placed.recording,
      notice: placed.notice, warning: placed.warning || null
    }
  });
});

router.post('/incidents/:id/cancel', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (row.reporter_id !== req.user.id && !req.user.roles.some((r) => ADMIN_ROLES.includes(r.role))) {
    return res.status(403).json({ ok: false, code: 'FORBIDDEN_ROLE', message: '无权取消该事件' });
  }
  if (['closed', 'cancelled'].includes(row.status)) return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '事件已结束' });
  db.get().prepare("UPDATE incidents SET status='cancelled', cancel_reason=?, version=version+1 WHERE id=?").run((req.body || {}).reason || 'user_cancelled', row.id);
  const dispatch = db.get().prepare('SELECT * FROM dispatches WHERE incident_id = ? ORDER BY created_at DESC LIMIT 1').get(row.id);
  if (dispatch && dispatch.vehicle_id) {
    db.get().prepare("UPDATE vehicles SET status='patrol', eta_minutes=NULL, updated_at=? WHERE id=?").run(now(), dispatch.vehicle_id);
  }
  addEvent(row.id, 'cancelled', req.user.id, { reason: (req.body || {}).reason || 'user_cancelled' });
  events.publish('incident.updated', row.place_id, { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
  audit(req.user.id, 'incident.cancel', 'incident', row.id, row.place_id, {});
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
});

router.post('/incidents/:id/dispatch', authRequired, requireRole(...ADMIN_ROLES), (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  if (!canPlace(req.user, row.place_id)) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权调度该辖区' });
  if (!['created', 'dispatched'].includes(row.status)) return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '当前状态不可派车' });
  const result = dispatchIncident(row, req.user.id, (req.body || {}).vehicleId || null);
  if (result.error) return res.status(result.error.status).json({ ok: false, code: result.error.code, message: result.error.message });
  alerts.markHandled(row.id);
  audit(req.user.id, 'incident.dispatch', 'incident', row.id, row.place_id, { vehicle: result.vehicle.id });
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
});

router.post('/incidents/:id/arrive', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const isAdmin = req.user.roles.some((r) => ADMIN_ROLES.includes(r.role));
  if (row.reporter_id !== req.user.id && !(isAdmin && canPlace(req.user, row.place_id))) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该事件' });
  if (!['dispatched', 'enroute'].includes(row.status)) return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '当前状态不可标记到达' });
  db.get().prepare("UPDATE incidents SET status='arrived', arrived_at=?, version=version+1 WHERE id=?").run(now(), row.id);
  const dispatch = db.get().prepare('SELECT * FROM dispatches WHERE incident_id=? ORDER BY created_at DESC LIMIT 1').get(row.id);
  if (dispatch && dispatch.vehicle_id) db.get().prepare("UPDATE vehicles SET status='on_scene', updated_at=? WHERE id=?").run(now(), dispatch.vehicle_id);
  addEvent(row.id, 'arrived', req.user.id, {});
  events.publish('incident.updated', row.place_id, { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
});

router.post('/incidents/:id/close', authRequired, (req, res) => {
  const row = db.get().prepare('SELECT * FROM incidents WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, code: 'NOT_FOUND', message: '事件不存在' });
  const isAdmin = req.user.roles.some((r) => ADMIN_ROLES.includes(r.role));
  if (row.reporter_id !== req.user.id && !(isAdmin && canPlace(req.user, row.place_id))) return res.status(403).json({ ok: false, code: 'FORBIDDEN_SCOPE', message: '无权操作该事件' });
  if (!['arrived', 'dispatched', 'enroute'].includes(row.status)) return res.status(409).json({ ok: false, code: 'CONFLICT_INCIDENT_STATE', message: '当前状态不可关闭' });
  db.get().prepare("UPDATE incidents SET status='closed', closed_at=?, version=version+1 WHERE id=?").run(now(), row.id);
  const dispatch = db.get().prepare('SELECT * FROM dispatches WHERE incident_id=? ORDER BY created_at DESC LIMIT 1').get(row.id);
  if (dispatch && dispatch.vehicle_id) db.get().prepare("UPDATE vehicles SET status='patrol', eta_minutes=NULL, updated_at=? WHERE id=?").run(now(), dispatch.vehicle_id);
  addEvent(row.id, 'closed', req.user.id, {});
  events.publish('incident.updated', row.place_id, { incident: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
  res.json({ ok: true, data: incidentView(db.get().prepare('SELECT * FROM incidents WHERE id=?').get(row.id)) });
});

module.exports = { router, incidentView, dispatchIncident, pickVehicle, addEvent, haversine };
