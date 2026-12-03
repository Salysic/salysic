'use strict';
/* 云通信：阿里云号码隐私保护（AXB 隐私号）。
 * 配置后，求救者与救援人员互相拨打虚拟号 X，双方真实号码不暴露；
 * 未配置或调用失败时自动回退系统直拨，保证呼救链路不中断。 */
const crypto = require('crypto');
const db = require('./db');

const DEFAULTS = {
  provider: 'system',
  accessKeyId: '',
  accessKeySecret: '',
  poolKey: '',
  regionId: 'cn-hangzhou',
  expireMinutes: 30,
  recording: false,
  callbackToken: ''
};

function getConfig() {
  const cfg = { ...DEFAULTS };
  try {
    const rows = db.get().prepare("SELECT key, value_json FROM settings WHERE key LIKE 'telephony.%'").all();
    rows.forEach((r) => {
      const name = r.key.replace('telephony.', '');
      if (!(name in cfg)) return;
      try { cfg[name] = JSON.parse(r.value_json); } catch (e) { /* ignore */ }
    });
  } catch (e) { /* 未初始化时用默认值 */ }
  return cfg;
}

function isConfigured(cfg) {
  return cfg.provider === 'aliyun' && !!cfg.accessKeyId && !!cfg.accessKeySecret && !!cfg.poolKey;
}

function mask(value) {
  if (!value) return '';
  const s = String(value);
  if (s.length <= 6) return '******';
  return '******' + s.slice(-4);
}

function status() {
  const cfg = getConfig();
  return {
    provider: cfg.provider,
    configured: isConfigured(cfg),
    accessKeyId: cfg.accessKeyId ? mask(cfg.accessKeyId) : '',
    poolKey: cfg.poolKey,
    regionId: cfg.regionId,
    expireMinutes: cfg.expireMinutes,
    recording: !!cfg.recording,
    callbackToken: cfg.callbackToken || '',
    callbackPath: '/api/v1/webhooks/telephony/aliyun'
  };
}

/* ---------------- 阿里云 RPC 签名 ---------------- */
function percentEncode(value) {
  return encodeURIComponent(String(value))
    .replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function signature(params, secret) {
  const canonical = Object.keys(params).sort()
    .map((k) => percentEncode(k) + '=' + percentEncode(params[k]))
    .join('&');
  const stringToSign = 'GET&' + percentEncode('/') + '&' + percentEncode(canonical);
  return crypto.createHmac('sha1', secret + '&').update(stringToSign).digest('base64');
}

/* 阿里云要求 Expiration 为东八区 yyyy-MM-dd HH:mm:ss */
function expireText(minutes) {
  const t = new Date(Date.now() + Math.max(5, Number(minutes) || 30) * 60000 + 8 * 3600 * 1000);
  return t.toISOString().slice(0, 19).replace('T', ' ');
}

async function bindAxb(cfg, phoneA, phoneB) {
  const params = {
    Action: 'BindAxb',
    Version: '2017-05-25',
    Format: 'JSON',
    AccessKeyId: cfg.accessKeyId,
    SignatureMethod: 'HMAC-SHA1',
    SignatureVersion: '1.0',
    SignatureNonce: crypto.randomUUID(),
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    RegionId: cfg.regionId || 'cn-hangzhou',
    PoolKey: cfg.poolKey,
    PhoneNoA: phoneA,
    PhoneNoB: phoneB,
    Expiration: expireText(cfg.expireMinutes)
  };
  if (cfg.recording) params.IsRecordingEnabled = 'true';
  params.Signature = signature(params, cfg.accessKeySecret);
  const qs = Object.keys(params).map((k) => percentEncode(k) + '=' + percentEncode(params[k])).join('&');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://dyplsapi.aliyuncs.com/?' + qs, { signal: controller.signal });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('云通信返回格式异常'); }
    if (!res.ok || (data.Code && data.Code !== 'OK')) {
      throw new Error(data.Message || ('云通信错误 ' + (data.Code || res.status)));
    }
    if (!data.SecretNo) throw new Error('云通信未返回隐私号');
    return {
      secretNo: data.SecretNo,
      subsId: data.SubsId || data.SecretNo,
      expiresAt: new Date(Date.now() + (Number(cfg.expireMinutes) || 30) * 60000).toISOString()
    };
  } finally {
    clearTimeout(timer);
  }
}

/* 发起通话：优先隐私号，失败自动回退系统直拨。 */
async function placeCall({ callerPhone, calleePhone }) {
  const cfg = getConfig();
  if (!isConfigured(cfg)) {
    return {
      mode: 'system', provider: 'system', phone: calleePhone, telUrl: 'tel:' + calleePhone,
      notice: '未配置云通信，使用系统直接拨号'
    };
  }
  try {
    const r = await bindAxb(cfg, callerPhone, calleePhone);
    return {
      mode: 'privacy', provider: 'aliyun', phone: r.secretNo, telUrl: 'tel:' + r.secretNo,
      virtualNumber: r.secretNo, providerRef: r.subsId, expiresAt: r.expiresAt,
      recording: !!cfg.recording,
      notice: '隐私号已分配，拨打该号码即可接通，双方真实号码不会显示'
    };
  } catch (e) {
    console.error('[telephony] 隐私号呼叫失败，回退直拨:', e && e.message);
    return {
      mode: 'system', provider: 'system', phone: calleePhone, telUrl: 'tel:' + calleePhone,
      fallback: true, warning: '云通信呼叫失败，已回退直接拨号：' + (e && e.message)
    };
  }
}

module.exports = {
  DEFAULTS, getConfig, isConfigured, status, placeCall,
  percentEncode, signature, expireText
};
