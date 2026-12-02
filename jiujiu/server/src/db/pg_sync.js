'use strict';
/* PostgreSQL 同步适配层：
 * 路由层大量使用 better-sqlite3 的同步 API（prepare/get/all/run/exec），
 * 这里用 worker_threads + SharedArrayBuffer + Atomics.wait 把异步 pg 调用
 * 阻塞成同步调用，从而在不改动路由代码的前提下切换到 PostgreSQL。
 * 单进程、低并发场景下足够稳定。 */
const path = require('path');
const { Worker, MessageChannel, receiveMessageOnPort } = require('worker_threads');

class PgStatement {
  constructor(owner, sql) {
    this.owner = owner;
    this.sql = sql;
  }
  get(...params) {
    return this.owner.call('get', this.sql, params);
  }
  all(...params) {
    return this.owner.call('all', this.sql, params);
  }
  run(...params) {
    return this.owner.call('run', this.sql, params);
  }
}

class PgDatabase {
  constructor(url) {
    this.seq = 0;
    this.signal = new Int32Array(new SharedArrayBuffer(4));
    const channel = new MessageChannel();
    this.port = channel.port1;
    this.worker = new Worker(path.join(__dirname, 'pg_worker.js'), {
      workerData: { url, port: channel.port2, signal: this.signal },
      transferList: [channel.port2]
    });
    this.worker.on('error', (err) => {
      console.error('[pg-worker] error', err && err.stack ? err.stack : err);
    });
    // 不阻止进程退出；HTTP 服务句柄会保持进程存活。
    this.worker.unref();
    if (typeof this.port.unref === 'function') this.port.unref();
  }

  call(kind, sql, params) {
    const id = ++this.seq;
    Atomics.store(this.signal, 0, 0);
    this.port.postMessage({ id, kind, sql, params });
    const status = Atomics.wait(this.signal, 0, 0, 30000);
    if (status === 'timed-out') throw new Error('PostgreSQL 查询超时：' + sql.slice(0, 120));
    const received = receiveMessageOnPort(this.port);
    if (!received) throw new Error('PostgreSQL 工作线程未返回结果');
    const msg = received.message;
    if (!msg || msg.id !== id) throw new Error('PostgreSQL 工作线程响应错乱');
    if (msg.error) throw new Error(msg.error);
    return msg.result;
  }

  exec(sql) {
    return this.call('exec', sql, []);
  }
  pragma() { /* PostgreSQL 无 PRAGMA，忽略 */ }
  prepare(sql) {
    return new PgStatement(this, sql);
  }
  close() {
    return this.worker.terminate();
  }
}

module.exports = { PgDatabase };
