'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function resolvePaths() {
  const dataDir = process.env.DATA_DIR || path.join(process.env.TMPDIR || '/tmp', 'jiujiu-data');
  const dbFile = process.env.DB_FILE || path.join(dataDir, 'jiujiu.db');
  return { dataDir, dbFile };
}

function now() { return new Date().toISOString(); }
function id(prefix) { return prefix + '_' + crypto.randomBytes(8).toString('hex'); }
function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash };
}

/* sql.js 兼容层：远端运行 Node 20 时，构建机编译的 better-sqlite3 ABI 可能不匹配，
 * 此时降级为纯 WASM 实现，接口与 better-sqlite3 的 prepare/get/all/run 保持一致。 */
class SqljsStatement {
  constructor(owner, sql) { this.owner = owner; this.sql = sql; }
  _stmt(params) {
    const st = this.owner.raw.prepare(this.sql);
    if (params && params.length) st.bind(params);
    return st;
  }
  get(...params) {
    const st = this._stmt(params);
    const row = st.step() ? st.getAsObject() : undefined;
    st.free();
    return row;
  }
  all(...params) {
    const st = this._stmt(params);
    const rows = [];
    while (st.step()) rows.push(st.getAsObject());
    st.free();
    return rows;
  }
  run(...params) {
    this.owner.raw.run(this.sql, params);
    const changes = this.owner.raw.getRowsModified();
    this.owner.persist();
    return { changes };
  }
}

class SqljsDatabase {
  constructor(file, SQL) {
    this.file = file;
    this.raw = fs.existsSync(file) ? new SQL.Database(fs.readFileSync(file)) : new SQL.Database();
  }
  exec(sql) { this.raw.exec(sql); this.persist(); }
  pragma() { /* sql.js 不支持 WAL，忽略 */ }
  prepare(sql) { return new SqljsStatement(this, sql); }
  persist() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, Buffer.from(this.raw.export()));
  }
}

let db;

async function init() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  // 生产环境：存在 DATABASE_URL 时优先使用 PostgreSQL（阿里云 RDS）
  if (process.env.DATABASE_URL) {
    const { PgDatabase } = require('./pg_sync');
    db = new PgDatabase(process.env.DATABASE_URL);
    db.exec(schemaSql);
    migrate(db);
    const count = db.prepare('SELECT COUNT(*) AS n FROM users').get();
    if (Number(count && count.n) === 0) seed(db);
    seedContent(db);
    console.log('[db] engine=postgres');
    return db;
  }

  const { dataDir, dbFile } = resolvePaths();
  fs.mkdirSync(dataDir, { recursive: true });
  let engine = 'better-sqlite3';
  try {
    if (process.env.DB_DRIVER === 'sql.js') throw new Error('forced sql.js');
    const Better = require('better-sqlite3');
    const candidate = new Better(dbFile);
    candidate.pragma('journal_mode = WAL');
    candidate.pragma('foreign_keys = ON');
    db = candidate;
  } catch (e) {
    engine = 'sql.js';
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs({ locateFile: (f) => require.resolve('sql.js/dist/' + f) });
    db = new SqljsDatabase(dbFile, SQL);
    db.exec('PRAGMA foreign_keys = ON;');
  }
  db.exec(schemaSql);
  migrate(db);
  seed(db);
  seedContent(db);
  console.log('[db] engine=' + engine + ' file=' + dbFile);
  return db;
}

/* 轻量迁移：为已有库补齐后来新增的列（失败说明列已存在，忽略）。 */
function migrate(d) {
  const columns = [
    ['volunteers', 'lat', 'REAL'], ['volunteers', 'lng', 'REAL'], ['volunteers', 'location_at', 'TEXT'],
    ['incidents', 'responder_id', 'TEXT'], ['incidents', 'responder_at', 'TEXT'],
    ['call_sessions', 'provider', 'TEXT'], ['call_sessions', 'provider_ref', 'TEXT'],
    ['call_sessions', 'virtual_number', 'TEXT'], ['call_sessions', 'mode', 'TEXT'],
    ['call_sessions', 'recording', 'INTEGER'], ['call_sessions', 'expires_at', 'TEXT'],
    ['call_sessions', 'recording_url', 'TEXT']
  ];
  columns.forEach(([table, name, type]) => {
    try { d.exec('ALTER TABLE ' + table + ' ADD COLUMN ' + name + ' ' + type); } catch (e) { /* 已存在 */ }
  });
}

function get() {
  if (!db) throw new Error('数据库尚未初始化');
  return db;
}

function seed(d) {
  const ts = now();
  const places = [
    ['p-hebei', null, 1, '河北省', 'province', 39.0, 116.0],
    ['p-sjz', 'p-hebei', 2, '石家庄市', 'city', 38.042, 114.514],
    ['p-zd', 'p-sjz', 3, '正定县', 'district', 38.146, 114.570],
    ['p-ty', 'p-zd', 4, '塔元庄村', 'village', 38.155013, 114.530996],
    ['p-yh', 'p-sjz', 3, '裕华区', 'district', 38.006, 114.545],
    ['p-yg', 'p-yh', 4, '阳光社区', 'community', null, null],
    ['p-xh', 'p-sjz', 3, '新华区', 'district', 38.052, 114.463],
    ['p-jm', 'p-xh', 4, '河北经贸大学', 'campus', 38.135655, 114.492808]
  ];
  const addPlace = d.prepare('INSERT OR IGNORE INTO places (id,parent_id,level,name,type,center_lat,center_lng) VALUES (?,?,?,?,?,?,?)');
  places.forEach((p) => addPlace.run(...p));

  d.prepare('INSERT OR IGNORE INTO legal_versions (version,body,published_at) VALUES (?,?,?)').run(
    '1.1',
    '本协议适用于救在身边 App 与智能急救平台。平台提供呼救、定位、调度协助，不替代 120 专业急救。用户应如实提供信息，紧急情况下应同时拨打 120。',
    ts
  );

  const users = [
    { id: 'u_admin', name: '平台管理员', email: 'admin@jiujiu.cn', phone: '13900000001', password: 'Admin12345', role: 'platform_admin', place: 'p-sjz' },
    { id: 'u_region', name: '石家庄区域管理员', email: 'region@jiujiu.cn', phone: '13900000002', password: 'Region12345', role: 'region_admin', place: 'p-sjz' },
    { id: 'u_org', name: '塔元庄机构管理员', email: 'org@jiujiu.cn', phone: '13900000003', password: 'Org12345', role: 'org_admin', place: 'p-ty' },
    { id: 'u_dispatch', name: '调度员 王琳', email: 'dispatch@jiujiu.cn', phone: '13900000004', password: 'Dispatch12345', role: 'dispatcher', place: 'p-sjz' },
    { id: 'u_citizen', name: '陈小满', email: 'chen@jiujiu.cn', phone: '13800000000', password: 'Citizen12345', role: 'citizen', place: 'p-ty' }
  ];
  const addUser = d.prepare('INSERT OR IGNORE INTO users (id,phone,email,password_salt,password_hash,name,created_at) VALUES (?,?,?,?,?,?,?)');
  const addRole = d.prepare('INSERT OR IGNORE INTO user_roles (user_id,role,place_id) VALUES (?,?,?)');
  users.forEach((u) => {
    const p = hashPassword(u.password);
    addUser.run(u.id, u.phone, u.email, p.salt, p.hash, u.name, ts);
    addRole.run(u.id, u.role, u.place);
  });

  const volunteerSeed = [
    ['vol_v1', 'u_vol1', 'p-ty', '张桂芳', '三星急救员', '持证急救员 · 邻里互助员', 128, '["红十字救护员证","AED"]', 'online', 0, 0, 300],
    ['vol_v2', 'u_vol2', 'p-ty', '李海峰', '二星急救员', '村委治保主任', 76, '["红十字救护员证"]', 'online', 0, 0, 520],
    ['vol_v3', 'u_vol3', 'p-ty', '王秀英', '一星志愿者', '邻里互助员', 18, '["待审核"]', 'offline', 0, 1, 860],
    ['vol_c1', 'u_vol4', 'p-yg', '刘洋', '三星急救员', '红十字急救员 · 物业', 156, '["红十字救护员证","AED"]', 'online', 0, 0, 150],
    ['vol_c2', 'u_vol5', 'p-yg', '周敏', '二星急救员', '社区卫生站护士', 92, '["护士执业证","AED"]', 'online', 0, 0, 340],
    ['vol_c3', 'u_vol6', 'p-yg', '孙浩', '一星志愿者', '楼栋长', 24, '["待审核"]', 'offline', 0, 1, 610],
    ['vol_u1', 'u_vol7', 'p-jm', '林可', '三星急救员', '校园急救队 · 大三', 112, '["红十字救护员证","AED"]', 'online', 0, 0, 220],
    ['vol_u2', 'u_vol8', 'p-jm', '高远', '二星急救员', '校红十字会会长', 84, '["红十字救护员证"]', 'online', 0, 0, 380],
    ['vol_u3', 'u_vol9', 'p-jm', '许晴', '一星志愿者', '新生急救队', 12, '["待审核"]', 'offline', 0, 1, 700]
  ];
  const addVolUser = d.prepare('INSERT OR IGNORE INTO users (id,phone,email,password_salt,password_hash,name,created_at) VALUES (?,?,?,?,?,?,?)');
  const addVol = d.prepare('INSERT OR IGNORE INTO volunteers (id,user_id,place_id,level,certs_json,status,duty,pending,hours_total,verified_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
  volunteerSeed.forEach((v, i) => {
    const phone = '1370000' + String(1000 + i);
    const email = 'vol' + (i + 1) + '@jiujiu.cn';
    const p = hashPassword('Vol12345');
    addVolUser.run(v[1], phone, email, p.salt, p.hash, v[3], ts);
    addRole.run(v[1], 'volunteer', v[2]);
    addVol.run(v[0], v[1], v[2], v[4], v[7], v[8], v[9], v[10], v[6], v[10] ? null : ts);
  });

  const vehicleSeed = [
    ['v1', 'p-ty', '塔元庄 01 号', '智能急救巡逻车 · 纯电', 'patrol', 86, 38.155013, 114.530996, 82, '村党群服务中心—塔元庄小学', '{"aed":1,"oxygen":1,"bandage":2,"stretcher":1,"kit":1}', 2],
    ['v2', 'p-ty', '塔元庄 02 号', '智能急救巡逻车 · 纯电', 'patrol', 41, 38.152118, 114.529156, 76, '村东—卫生室', '{"aed":1,"oxygen":1,"bandage":2,"stretcher":1,"kit":1}', 3],
    ['v3', 'p-ty', '塔元庄 03 号', '智能急救巡逻车 · 纯电', 'charging', 32, 38.1553, 114.5314, 0, '充电站 · 党群服务中心后院', '{"aed":1,"oxygen":1,"bandage":1,"stretcher":1,"kit":1}', 4],
    ['c1', 'p-yg', '阳光 01 号', '智能急救巡逻车 · 纯电', 'patrol', 78, null, null, 80, '南门—中心花园', '{"aed":1,"oxygen":1,"bandage":2,"stretcher":1,"kit":1}', 2],
    ['c2', 'p-yg', '阳光 02 号', '智能急救巡逻车 · 纯电', 'charging', 36, null, null, 0, '充电站 · 地下车库', '{"aed":1,"oxygen":1,"bandage":2,"stretcher":1,"kit":1}', 3],
    ['u1', 'p-jm', '经贸 01 号', '智能急救巡逻车 · 纯电', 'patrol', 92, 38.138002, 114.492799, 88, '图书馆—东区宿舍', '{"aed":1,"oxygen":1,"bandage":2,"stretcher":1,"kit":1}', 2],
    ['u2', 'p-jm', '经贸 02 号', '智能急救巡逻车 · 纯电', 'patrol', 64, 38.134368, 114.489679, 72, '操场—西教学楼', '{"aed":1,"oxygen":1,"bandage":2,"stretcher":1,"kit":1}', 3],
    ['u3', 'p-jm', '经贸 03 号', '智能急救巡逻车 · 纯电', 'charging', 28, 38.13432, 114.491945, 0, '充电站 · 校医院', '{"aed":1,"oxygen":1,"bandage":1,"stretcher":1,"kit":1}', 4]
  ];
  const addVehicle = d.prepare('INSERT OR IGNORE INTO vehicles (id,place_id,name,model,status,battery,lat,lng,range_km,zone,supplies_json,eta_minutes,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  vehicleSeed.forEach((v) => addVehicle.run(...v, ts));

  const aedSeed = [
    ['v-aed-1', 'p-ty', '塔元庄村党群服务中心 AED', '正定镇塔元庄村党群服务中心一层大厅', '24 小时可取', 'normal', 87, '2028-06', '王强 · 村委值班员', 38.155013, 114.530996, '2026-11-28'],
    ['v-aed-2', 'p-ty', '塔元庄小学门卫室 AED', '塔元庄小学正门门卫室', '上学日 7:00–18:00', 'pending', 74, '2027-12', '赵敏 · 校医', 38.152118, 114.529156, '2026-10-30'],
    ['c-aed-1', 'p-yg', '阳光社区党群服务中心 AED', '裕华路街道阳光社区党群服务中心', '24 小时可取', 'normal', 91, '2028-03', '刘洋 · 物业', null, null, '2026-11-30'],
    ['c-aed-2', 'p-yg', '阳光社区地下车库 AED', '地下车库 B1 电梯厅', '24 小时可取', 'pending', 68, '2027-09', '刘洋 · 物业', null, null, '2026-10-21'],
    ['u-aed-1', 'p-jm', '图书馆一层大厅 AED', '图书馆一层大厅服务台旁', '开放时间可取', 'normal', 95, '2028-09', '林可 · 校园急救队', 38.138002, 114.492799, '2026-12-01'],
    ['u-aed-2', 'p-jm', '体育馆西门 AED', '体育馆西门入口处', '开放时间可取', 'pending', 62, '2027-07', '校医院设备科', 38.1383, 114.49635, '2026-10-15']
  ];
  const addAed = d.prepare('INSERT OR IGNORE INTO aeds (id,place_id,name,address,hours,status,battery_pct,electrode_expiry,manager_name,lat,lng,last_inspection_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  aedSeed.forEach((a) => addAed.run(...a, ts));

  const taskSeed = [
    ['task-v1', 'p-ty', '独居老人上门测血压', '为村内独居老人测量血压并记录用药情况', '2026-12-02T15:00:00+08:00', '2026-12-02T15:30:00+08:00', 1, 0.5],
    ['task-v2', 'p-ty', '村小学急救课助教', '协助村医开展心肺复苏与 AED 使用教学', '2026-12-03T09:00:00+08:00', '2026-12-03T10:30:00+08:00', 2, 1.5],
    ['task-v3', 'p-ty', '党群服务中心 AED 月度巡检', '检查设备在位、电量与电极片效期', '2026-12-05T09:00:00+08:00', '2026-12-05T12:00:00+08:00', 1, 0.5],
    ['task-c1', 'p-yg', '社区运动会急救保障', '携带急救包驻场保障', '2026-12-05T08:30:00+08:00', '2026-12-05T11:30:00+08:00', 2, 3],
    ['task-c2', 'p-yg', '独居老人探访与用药提醒', '上门探访并核对用药', '2026-12-02T16:00:00+08:00', '2026-12-02T16:40:00+08:00', 1, 0.7],
    ['task-u1', 'p-jm', '校园夜跑急救保障', '操场夜跑活动急救值守', '2026-12-04T19:00:00+08:00', '2026-12-04T21:00:00+08:00', 2, 2],
    ['task-u2', 'p-jm', '图书馆急救角值班', '值班并解答师生急救咨询', '2026-12-06T14:00:00+08:00', '2026-12-06T16:00:00+08:00', 1, 2]
  ];
  const addTask = d.prepare('INSERT OR IGNORE INTO tasks (id,place_id,title,description,scheduled_start,scheduled_end,need_count,hours,status) VALUES (?,?,?,?,?,?,?,?,?)');
  taskSeed.forEach((t) => addTask.run(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], 'open'));

  const courseSeed = [
    ['course-cpr', '心肺复苏（CPR）', '基础急救', 8, '["评估现场安全","判断意识与呼吸","呼救并拨打 120","胸外按压 30 次","开放气道人工呼吸 2 次","持续循环直至救援到达"]'],
    ['course-aed', 'AED 自动体外除颤器', '基础急救', 6, '["打开 AED 电源","按图示粘贴电极片","所有人离开患者","分析心律","按提示除颤","除颤后立即继续 CPR"]'],
    ['course-heimlich', '海姆立克急救法', '急症处置', 5, '["识别气道梗阻","站到患者身后","拳眼顶住肚脐上方","快速向上向内冲击","异物排出后观察"]'],
    ['course-bleeding', '创伤止血与包扎', '创伤急救', 7, '["佩戴手套防护","直接压迫止血","加压包扎","抬高患肢","严重出血使用止血带"]']
  ];
  const addCourse = d.prepare('INSERT OR IGNORE INTO courses (id,title,category,minutes,steps_json) VALUES (?,?,?,?,?)');
  courseSeed.forEach((c) => addCourse.run(c[0], c[1], c[2], c[3], c[4]));

  // 市民健康档案与紧急联系人（初始数据）
  d.prepare('INSERT OR IGNORE INTO health_profiles (user_id,name,age,blood,allergy,history,meds,version,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('u_citizen', '陈小满', '32', 'A', '青霉素', '高血压', '氨氯地平', 1, ts);
  const addContact = d.prepare('INSERT OR IGNORE INTO contacts (id,user_id,name,phone,relation,notify) VALUES (?,?,?,?,?,?)');
  addContact.run('ct_c1', 'u_citizen', '陈建国', '13800000001', '父亲', 1);
  addContact.run('ct_c2', 'u_citizen', '李小燕', '13800000002', '配偶', 1);
}

/* 培训、题库、公告属于运营内容：无论数据库是否全新，只要目标表为空就补齐基础数据。 */
function seedContent(d) {
  const ts = now();
  const count = (table) => Number((d.prepare('SELECT COUNT(*) AS n FROM ' + table).get() || {}).n || 0);

  if (count('training_sessions') === 0) {
    const rows = [
      ['tr-1', 'p-ty', '心肺复苏与 AED 实操班', '基础急救', '面向村民与志愿者，掌握成人 CPR 与 AED 使用，考核合格颁发培训证明。', '王琳 · 调度员', '塔元庄村党群服务中心 二楼活动室', '2026-12-12T09:00:00+08:00', '2026-12-12T12:00:00+08:00', '2026-12-10T18:00:00+08:00', 30, 'open'],
      ['tr-2', 'p-jm', '创伤止血与包扎专题', '创伤急救', '针对校园常见运动损伤与意外创伤，练习直接压迫、加压包扎与止血带使用。', '赵敏 · 校医', '河北经贸大学校医院 培训室', '2026-12-19T14:00:00+08:00', '2026-12-19T16:30:00+08:00', '2026-12-17T18:00:00+08:00', 24, 'open'],
      ['tr-3', 'p-jm', '校园急救员认证班', '认证培训', '系统学习急救流程并通过理论与实操考核，合格者纳入校园急救队。', '校红十字会', '河北经贸大学图书馆 报告厅', '2026-12-26T09:00:00+08:00', '2026-12-26T17:00:00+08:00', '2026-12-22T18:00:00+08:00', 50, 'open']
    ];
    const add = d.prepare(`INSERT INTO training_sessions
      (id,place_id,title,category,description,teacher,location,starts_at,ends_at,signup_deadline,quota,status,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    rows.forEach((r) => add.run(...r, ts));
  }

  if (count('quiz_questions') === 0) {
    const qs = [
      ['q-1', '心肺复苏', '成人心肺复苏时，胸外按压的频率应为？', ['每分钟 60–80 次', '每分钟 100–120 次', '每分钟 140–160 次', '越快越好'], 1, '指南推荐成人按压频率 100–120 次/分，过快会影响按压深度与回弹。'],
      ['q-2', '心肺复苏', '成人胸外按压的深度约为？', ['1–2 厘米', '5–6 厘米', '8–10 厘米', '越深越好'], 1, '成人按压深度 5–6 厘米，按压后要让胸廓充分回弹。'],
      ['q-3', '心肺复苏', '单人成人心肺复苏的按压与人工呼吸比例是？', ['15:2', '30:2', '5:1', '10:2'], 1, '单人或双人成人 CPR 均采用 30 次按压配合 2 次人工呼吸。'],
      ['q-4', 'AED', 'AED 电极片的正确粘贴位置是？', ['右上胸壁与左侧乳头外侧', '两侧乳头正上方', '腹部两侧', '背部正中'], 0, '一片贴右上胸壁、一片贴左乳头外侧腋中线，避开起搏器与伤口。'],
      ['q-5', 'AED', 'AED 分析心律时，施救者应该？', ['继续胸外按压', '让所有人离开患者', '搬动患者', '给患者喂水'], 1, '分析心律时必须确保无人接触患者，避免干扰并防止触电。'],
      ['q-6', '气道异物', '成人海姆立克急救法的冲击位置在？', ['肚脐下方', '肚脐上方两横指处', '胸骨正中', '锁骨下方'], 1, '拳眼置于肚脐上方两横指，快速向上向内冲击。'],
      ['q-7', '创伤急救', '外伤大出血现场首选的处理是？', ['直接压迫止血', '立即冰敷', '抬高患肢即可', '用嘴吸出积血'], 0, '直接压迫是最快速有效的止血方法，必要时再加压包扎或使用止血带。'],
      ['q-8', '急症处置', '烧烫伤现场正确的处理是？', ['涂抹牙膏', '用流动冷水持续冲洗', '立即挑破水泡', '涂抹酱油'], 1, '尽快用流动冷水冲洗 15–20 分钟降温，不要涂抹牙膏、酱油等。'],
      ['q-9', '急症处置', '遇到癫痫发作，正确的做法是？', ['强行按压四肢', '往嘴里塞硬物', '移开周围危险物并记录时间', '掐人中'], 2, '保护患者避免二次伤害，记录发作时间，不要强行约束或塞入异物。'],
      ['q-10', '急救流程', '发现有人倒地无反应、无呼吸，首先应？', ['立即开始心肺复苏并让人取 AED', '先拍照留证', '摇晃患者等待苏醒', '给患者喝水'], 0, '确认环境安全后，呼救、拨打 120、立即 CPR 并尽快取用 AED。'],
      ['q-11', '儿童急救', '儿童心肺复苏的按压深度约为胸廓前后径的？', ['1/5', '1/3', '1/2', '整个胸廓'], 1, '儿童按压深度约为胸廓前后径的 1/3，婴儿约 4 厘米、儿童约 5 厘米。'],
      ['q-12', '急救流程', '拨打 120 时应重点说明？', ['只说小区名字', '位置、患者情况与联系电话', '挂断等待回拨', '只发短信'], 1, '清晰说明准确位置、患者意识呼吸情况与联系电话，并保持电话畅通。']
    ];
    const add = d.prepare(`INSERT INTO quiz_questions (id,category,question,options_json,answer_index,explanation,created_at)
      VALUES (?,?,?,?,?,?,?)`);
    qs.forEach((q) => add.run(q[0], q[1], q[2], JSON.stringify(q[3]), q[4], q[5], ts));
  }

  if (count('announcements') === 0) {
    const rows = [
      ['an-1', null, '冬季心脑血管急症高发提醒', '气温骤降，老人出现胸痛、胸闷、口角歪斜、言语不清时请立即拨打 120，并及时取用就近 AED。', 'warning', 1, null],
      ['an-2', 'p-ty', '周末心肺复苏与 AED 免费培训班报名中', '12 月 12 日上午在村党群服务中心开课，考核合格颁发培训证明，欢迎村民与志愿者报名。', 'info', 1, null],
      ['an-3', 'p-jm', '校园 AED 点位完成巡检', '图书馆、体育馆等点位 AED 已完成月度巡检，设备状态正常，可随时取用。', 'success', 0, null]
    ];
    const add = d.prepare('INSERT INTO announcements (id,place_id,title,body,level,pinned,expires_at,created_at) VALUES (?,?,?,?,?,?,?,?)');
    rows.forEach((r) => add.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], ts));
  }

  seedDevices(d, ts);
}

/* 智能设备示例：可穿戴、AED 物联网与车载终端各若干台，便于首次进入即有真实数据。 */
function seedDevices(d, ts) {
  const n = Number((d.prepare('SELECT COUNT(*) AS n FROM devices').get() || {}).n || 0);
  if (n > 0) return;
  const token = () => crypto.randomBytes(20).toString('hex');
  const rows = [
    ['d-watch-1', 'p-ty', 'wearable', '陈小满的智能手表', 'HUAWEI Watch D', 'SN-WD-2026-001', 'online', 76, 'u_citizen', null, token(), null, '{"hr":72,"spo2":98}'],
    ['d-band-1', 'p-ty', 'wearable', '家庭备用健康手环', 'Mi Band 9 Pro', 'SN-MB-2026-088', 'offline', 54, null, 'JJ-DEMO-8888', token(), null, '{}'],
    ['d-vol-1', 'p-ty', 'wearable', '张桂芳的急救手环', 'Xiaomi Watch S4', 'SN-XW-2026-012', 'online', 88, 'u_vol1', null, token(), null, '{"hr":68,"spo2":97}'],
    ['d-aed-1', 'p-ty', 'aed', '党群服务中心 AED 网关', 'AED-IoT G2', 'SN-AED-1001', 'online', 87, null, 'JJ-AED1-0001', token(), 'v-aed-1', '{"signal":4}'],
    ['d-aed-2', 'p-ty', 'aed', '塔元庄小学 AED 网关', 'AED-IoT G2', 'SN-AED-1002', 'alarm', 12, null, 'JJ-AED2-0002', token(), 'v-aed-2', '{"signal":2}'],
    ['d-veh-1', 'p-ty', 'vehicle', '塔元庄 01 号车载终端', 'Rescue-T Box', 'SN-VEH-2001', 'online', 86, null, 'JJ-VEH1-0001', token(), 'v1', '{"signal":5,"firmware":"2.4.1"}']
  ];
  const add = d.prepare(`INSERT OR IGNORE INTO devices
    (id,place_id,type,name,model,serial_no,status,battery,owner_user_id,bind_code,ingest_token,ref_id,meta_json,last_seen_at,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  rows.forEach((r) => add.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12], ts, ts, ts));

  const addTel = d.prepare('INSERT INTO device_telemetry (id,device_id,hr,spo2,lat,lng,battery,payload_json,at) VALUES (?,?,?,?,?,?,?,?,?)');
  [[76, 98, 38.155013, 114.530996, 76], [74, 98, 38.155021, 114.531002, 76], [71, 97, 38.155033, 114.530988, 75]]
    .forEach((t, i) => addTel.run('tel_seed_' + i, 'd-watch-1', t[0], t[1], t[2], t[3], t[4], '{}', new Date(Date.now() - i * 3600000).toISOString()));

  const addEvent = d.prepare('INSERT INTO device_events (id,device_id,user_id,level,type,message,created_at) VALUES (?,?,?,?,?,?,?)');
  addEvent.run('dev_ev_seed_1', 'd-aed-2', null, 'warning', 'battery', 'AED 网关电量偏低：12%，请尽快检查供电', ts);
  addEvent.run('dev_ev_seed_2', 'd-watch-1', 'u_citizen', 'info', 'bind', '陈小满 绑定设备 陈小满的智能手表', ts);
}

module.exports = { init, get, hashPassword };
