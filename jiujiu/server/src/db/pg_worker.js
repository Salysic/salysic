'use strict';
/* PostgreSQL 工作线程：接收主线程的同步查询请求，转成异步 pg 调用后回传结果。
 * 同时负责把 SQLite 方言（? 占位符、INSERT OR IGNORE、PRAGMA）转换为 PostgreSQL 方言。 */
const { workerData } = require('worker_threads');

const { url, port, signal } = workerData;

let poolPromise = null;

function buildConfig(rawUrl) {
  const u = new URL(rawUrl);
  const sslmode = (u.searchParams.get('sslmode') || '').toLowerCase();
  u.searchParams.delete('sslmode');
  // 当前阿里云 RDS 未开启 SSL，默认不启用；开启后把 URL 改为 sslmode=require 即可。
  const ssl = sslmode === 'require' || sslmode === 'prefer' || sslmode === 'verify-full' || sslmode === 'verify-ca'
    ? { rejectUnauthorized: false }
    : false;
  return { connectionString: u.toString(), ssl };
}

async function getPool() {
  if (!poolPromise) {
    poolPromise = (async () => {
      if (process.env.PG_MEM === '1') {
        const { newDb } = require('pg-mem');
        const mem = newDb();
        const { Pool } = mem.adapters.createPg();
        return new Pool();
      }
      const { Pool } = require('pg');
      const config = buildConfig(url);
      const pool = new Pool(Object.assign({ max: 5, idleTimeoutMillis: 30000 }, config));
      pool.on('error', (err) => console.error('[pg-pool]', err && err.message ? err.message : err));
      return pool;
    })();
  }
  return poolPromise;
}

/* 把 ? 占位符替换为 $1..$n（跳过字符串字面量中的 ?） */
function replacePlaceholders(sql) {
  let out = '';
  let n = 0;
  let inString = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inString && sql[i + 1] === "'") {
        out += sql[i + 1];
        i += 1;
      } else {
        inString = !inString;
      }
    } else if (ch === '?' && !inString) {
      n += 1;
      out += '$' + n;
    } else {
      out += ch;
    }
  }
  return out;
}

function translate(sql) {
  let s = String(sql).trim();
  if (s.endsWith(';')) s = s.slice(0, -1).trim();
  let ignore = false;
  if (/^INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(s)) {
    ignore = true;
    s = s.replace(/^INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');
  }
  if (ignore && !/ON\s+CONFLICT/i.test(s)) s += ' ON CONFLICT DO NOTHING';
  return replacePlaceholders(s);
}

/* exec 用于建表脚本：逐行剔除 PRAGMA，其余原样交给 PostgreSQL（支持多语句） */
function cleanExec(sql) {
  return String(sql)
    .split('\n')
    .filter((line) => !/^\s*PRAGMA\b/i.test(line))
    .join('\n');
}

port.on('message', async (msg) => {
  let result = null;
  let error = null;
  try {
    const pool = await getPool();
    if (msg.kind === 'exec') {
      await pool.query(cleanExec(msg.sql));
      result = { ok: true };
    } else {
      const text = translate(msg.sql);
      const res = await pool.query(text, msg.params || []);
      if (msg.kind === 'get') result = res.rows[0];
      else if (msg.kind === 'all') result = res.rows;
      else result = { changes: res.rowCount || 0 };
    }
  } catch (e) {
    error = e && e.message ? e.message : String(e);
  }
  port.postMessage({ id: msg.id, result, error });
  Atomics.store(signal, 0, 1);
  Atomics.notify(signal, 0);
});
