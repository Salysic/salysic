'use strict';
/* 权限目录、系统角色默认授权与鉴权中间件。
 * 权限点全部落库，自定义角色可自由组合；服务端每个管理接口都显式校验权限。 */
const db = require('./db');

function now() { return new Date().toISOString(); }

const MODULES = [
  { code: 'dashboard', name: '调度总览' },
  { code: 'incident', name: '急救事件' },
  { code: 'vehicle', name: '车辆与物资' },
  { code: 'volunteer', name: '志愿者' },
  { code: 'task', name: '服务任务' },
  { code: 'aed', name: 'AED 设备' },
  { code: 'device', name: '智能设备' },
  { code: 'place', name: '组织架构' },
  { code: 'user', name: '用户管理' },
  { code: 'role', name: '角色权限' },
  { code: 'notification', name: '通知中心' },
  { code: 'training', name: '培训管理' },
  { code: 'content', name: '内容运营' },
  { code: 'audit', name: '审计日志' },
  { code: 'setting', name: '系统设置' }
];

const PERMISSIONS = [
  ['dashboard.view', 'dashboard', '查看调度总览', '查看 KPI、趋势与实时事件'],
  ['incident.view', 'incident', '查看急救事件', '查看事件列表与详情'],
  ['incident.dispatch', 'incident', '派车调度', '为事件派车、改派与指派志愿者'],
  ['incident.close', 'incident', '结案与取消', '标记到达、结案、取消事件'],
  ['incident.export', 'incident', '导出事件', '导出事件 CSV'],
  ['vehicle.view', 'vehicle', '查看车辆', '查看车辆状态、电量与物资'],
  ['vehicle.command', 'vehicle', '下发车辆指令', '派车、召回、充电指令'],
  ['vehicle.edit', 'vehicle', '管理车辆', '新增、编辑、删除车辆与更新位置'],
  ['volunteer.view', 'volunteer', '查看志愿者', '查看志愿者档案、值守与时长'],
  ['volunteer.verify', 'volunteer', '审核志愿者', '通过或驳回志愿者申请'],
  ['volunteer.edit', 'volunteer', '管理志愿者', '调整等级、证书与状态'],
  ['task.view', 'task', '查看任务', '查看服务任务与报名情况'],
  ['task.manage', 'task', '管理任务', '新增、编辑、删除服务任务'],
  ['aed.view', 'aed', '查看 AED', '查看设备分布、电量与巡检'],
  ['aed.inspect', 'aed', '记录巡检', '提交 AED 巡检结果'],
  ['aed.edit', 'aed', '管理 AED', '新增、编辑、删除设备'],
  ['device.view', 'device', '查看智能设备', '查看可穿戴、AED 物联网与车载终端'],
  ['device.manage', 'device', '管理智能设备', '新增、编辑、删除设备与轮换接入令牌'],
  ['place.view', 'place', '查看组织', '查看组织架构与辖区'],
  ['place.manage', 'place', '管理组织', '新增、编辑、删除辖区'],
  ['user.view', 'user', '查看用户', '查看用户列表与角色'],
  ['user.manage', 'user', '管理用户', '创建、禁用、重置密码与分配角色'],
  ['role.view', 'role', '查看角色', '查看角色与权限矩阵'],
  ['role.manage', 'role', '管理角色', '创建自定义角色并配置权限'],
  ['notification.view', 'notification', '查看通知', '查看站内通知'],
  ['notification.send', 'notification', '发送通知', '向指定辖区或角色发送通知'],
  ['training.view', 'training', '查看培训', '查看培训期次、名额与报名名单'],
  ['training.manage', 'training', '管理培训', '新增/编辑/结束培训期次，审核报名与结业'],
  ['announcement.manage', 'content', '管理公告', '发布与下线首页公告'],
  ['quiz.view', 'content', '查看考核', '查看题库与用户考核成绩'],
  ['quiz.manage', 'content', '管理题库', '新增、编辑、删除急救考核题目'],
  ['audit.view', 'audit', '查看审计日志', '查询管理操作留痕'],
  ['setting.manage', 'setting', '系统设置', '配置地图、协议与数据维护']
];

const SYSTEM_ROLES = [
  ['platform_admin', '平台管理员', '全平台最高权限，可管理角色、设置与全部业务'],
  ['region_admin', '区域管理员', '管理本区域及下级辖区的事件、资源与用户'],
  ['org_admin', '机构管理员', '管理本机构（村/社区/校园）资源与志愿者'],
  ['dispatcher', '调度员', '负责接警、派车与事件状态流转'],
  ['citizen', '居民', '呼救、学习与个人健康管理'],
  ['volunteer', '志愿者', '接受任务、值守与巡检']
];

const ALL = PERMISSIONS.map((p) => p[0]);
const ROLE_DEFAULTS = {
  platform_admin: ALL,
  region_admin: ALL.filter((p) => !['role.manage', 'setting.manage'].includes(p)),
  org_admin: [
    'dashboard.view', 'incident.view', 'incident.dispatch', 'incident.close', 'incident.export',
    'vehicle.view', 'vehicle.command', 'vehicle.edit', 'volunteer.view', 'volunteer.verify', 'volunteer.edit',
    'task.view', 'task.manage', 'aed.view', 'aed.inspect', 'aed.edit', 'device.view', 'device.manage', 'place.view',
    'user.view', 'user.manage', 'notification.view', 'notification.send', 'audit.view',
    'training.view', 'training.manage', 'announcement.manage', 'quiz.view'
  ],
  dispatcher: [
    'dashboard.view', 'incident.view', 'incident.dispatch', 'incident.close',
    'vehicle.view', 'vehicle.command', 'volunteer.view', 'task.view', 'aed.view', 'device.view',
    'notification.view', 'training.view'
  ],
  citizen: [],
  volunteer: []
};

function seed() {
  const d = db.get();
  const ts = now();
  const addRole = d.prepare('INSERT OR IGNORE INTO roles (code,name,description,is_system,created_at) VALUES (?,?,?,?,?)');
  const updRole = d.prepare('UPDATE roles SET name = ?, description = ?, is_system = 1 WHERE code = ?');
  SYSTEM_ROLES.forEach(([code, name, description]) => {
    addRole.run(code, name, description, 1, ts);
    updRole.run(name, description, code);
  });
  const addPerm = d.prepare('INSERT OR IGNORE INTO permissions (code,module,name,description) VALUES (?,?,?,?)');
  const updPerm = d.prepare('UPDATE permissions SET module = ?, name = ?, description = ? WHERE code = ?');
  PERMISSIONS.forEach(([code, module, name, description]) => {
    addPerm.run(code, module, name, description);
    updPerm.run(module, name, description, code);
  });
  const addRp = d.prepare('INSERT OR IGNORE INTO role_permissions (role_code,permission_code) VALUES (?,?)');
  Object.keys(ROLE_DEFAULTS).forEach((role) => {
    ROLE_DEFAULTS[role].forEach((perm) => addRp.run(role, perm));
  });
}

function permissionCatalog() {
  const rows = db.get().prepare('SELECT code,module,name,description FROM permissions ORDER BY module, code').all();
  return MODULES.map((m) => ({
    code: m.code,
    name: m.name,
    permissions: rows.filter((r) => r.module === m.code).map((r) => ({
      code: r.code, name: r.name, description: r.description
    }))
  }));
}

function rolePermissions(roleCode) {
  return db.get().prepare('SELECT permission_code FROM role_permissions WHERE role_code = ?').all(roleCode)
    .map((r) => r.permission_code);
}

function permissionsFor(user) {
  if (!user) return [];
  const roleCodes = (user.roles || []).map((r) => r.role);
  if (roleCodes.includes('platform_admin')) return ALL.slice();
  if (!roleCodes.length) return [];
  const placeholders = roleCodes.map(() => '?').join(',');
  const rows = db.get().prepare(`SELECT DISTINCT permission_code FROM role_permissions WHERE role_code IN (${placeholders})`).all(...roleCodes);
  return rows.map((r) => r.permission_code);
}

function hasPermission(user, code) {
  if (!user) return false;
  const perms = user.permissions || permissionsFor(user);
  return perms.includes(code);
}

function requirePermission(...codes) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED', message: '请先登录' });
    const perms = req.permissions || permissionsFor(req.user);
    const ok = codes.every((code) => perms.includes(code));
    if (!ok) {
      return res.status(403).json({ ok: false, code: 'FORBIDDEN_PERMISSION', message: '缺少权限：' + codes.join(', ') });
    }
    next();
  };
}

/* 取得拥有任一权限、且辖区可见的用户（用于通知触达） */
function usersWithPermission(user, codes) {
  const d = db.get();
  const wanted = Array.isArray(codes) ? codes : [codes];
  const roleRows = d.prepare('SELECT DISTINCT role_code FROM role_permissions').all();
  const rolePerms = new Map();
  roleRows.forEach((r) => {
    if (!rolePerms.has(r.role_code)) rolePerms.set(r.role_code, []);
  });
  const pairs = d.prepare('SELECT role_code, permission_code FROM role_permissions').all();
  pairs.forEach((p) => {
    if (rolePerms.has(p.role_code)) rolePerms.get(p.role_code).push(p.permission_code);
  });
  const users = d.prepare('SELECT id,name,phone,email FROM users WHERE disabled_at IS NULL').all();
  const roleRowsAll = d.prepare('SELECT user_id, role, place_id FROM user_roles').all();
  const byUser = new Map();
  roleRowsAll.forEach((r) => {
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
    byUser.get(r.user_id).push({ role: r.role, place_id: r.place_id });
  });
  return users.filter((u) => {
    const roles = byUser.get(u.id) || [];
    if (!roles.length) return false;
    const isPlatform = roles.some((r) => r.role === 'platform_admin');
    const granted = new Set();
    roles.forEach((r) => (rolePerms.get(r.role) || []).forEach((p) => granted.add(p)));
    if (!isPlatform && !wanted.some((p) => granted.has(p))) return false;
    return true;
  }).map((u) => ({ ...u, roles: byUser.get(u.id) || [] }));
}

module.exports = {
  MODULES, PERMISSIONS, SYSTEM_ROLES, ROLE_DEFAULTS,
  seed, permissionCatalog, rolePermissions, permissionsFor, hasPermission,
  requirePermission, usersWithPermission
};
