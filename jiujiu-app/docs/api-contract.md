# 救在身边 · 后端接口契约

> 状态：前端已接入 `api.js`（请求封装 + 离线队列），当前 `baseUrl` 为空，所有写操作只进入本机 outbox，不会伪造上传成功。接入真实服务时调用 `JJ_API.setBaseUrl('https://api.example.com/api/v1')` 即可。

## 1. 通用约定

- Base URL：`https://{host}/api/v1`
- 传输：HTTPS + JSON（`application/json; charset=utf-8`）
- 鉴权：`Authorization: Bearer <JWT>`；刷新令牌通过 `POST /auth/refresh`
- 时间：ISO 8601，UTC（如 `2026-12-02T07:30:00Z`）
- 坐标：`GCJ-02`，经纬度保留 6 位小数
- 幂等：所有写接口必须带 `X-Idempotency-Key`，服务端保留 24 小时
- 分页：`?page=1&page_size=20`，返回 `{ items, page, page_size, total }`
- 统一响应：

```json
{ "ok": true, "data": {}, "request_id": "req_..." }
```

```json
{ "ok": false, "code": "FORBIDDEN_SCOPE", "message": "无权访问该辖区", "request_id": "req_..." }
```

- 常用错误码：`UNAUTHORIZED`、`FORBIDDEN_SCOPE`、`VALIDATION_FAILED`、`CONFLICT_VERSION`、`RATE_LIMITED`、`UPSTREAM_120_TIMEOUT`、`INTERNAL`
- 限流：个人 60 req/min，调度席位 600 req/min，超限返回 `429` + `Retry-After`

## 2. 角色与数据范围

| 角色 | 范围 | 关键权限 |
|---|---|---|
| `platform_admin` | 全平台 | 辖区、角色、协议、导出、审计 |
| `region_admin` | 本市/区县 | 本辖区调度、志愿者审核、导出 |
| `org_admin` | 单村/社区/学校 | 本机构车辆、物资、志愿者初审 |
| `dispatcher` | 值班辖区 | 接警、派车、通话，不可改权限 |
| `volunteer` | 本辖区 | 值守、接单、签到、巡检 |
| `citizen` | 本人 | 呼救、健康档案、协议授权 |

服务端必须按 JWT 内的 `scope_places` 做行级过滤；客户端传入的 `place` 仅作参考，不能作为授权依据。

## 3. 认证与协议

### POST /auth/login

```json
{ "phone": "138****6621", "code": "123456", "device_id": "web-demo" }
```

```json
{ "access_token": "...", "refresh_token": "...", "expires_in": 7200,
  "user": { "id": "u_1", "name": "陈小满", "roles": ["citizen"], "scope_places": ["塔元庄村"] } }
```

### GET /consent
返回当前协议版本与用户同意记录。

### POST /consent

```json
{ "version": "1.1", "scope": ["location", "health", "contacts"], "agreed_at": "2026-12-02T07:30:00Z" }
```

服务端必须留存版本、时间、IP/设备摘要，供合规审计；协议升级后旧记录不自动视为同意。

## 4. 呼救与调度

### POST /incidents

```json
{
  "source": "app_sos",
  "scene": "village",
  "place": "塔元庄村",
  "location": { "lat": 38.146, "lng": 114.571, "accuracy_m": 8 },
  "contact": { "name": "陈小满", "phone": "138****6621" },
  "symptoms": ["倒地", "无呼吸"],
  "consent_version": "1.1"
}
```

```json
{ "incident_id": "inc_...", "status": "dispatched", "dispatch_id": "dsp_...",
  "eta_minutes": 2, "vehicle": { "id": "v1", "name": "塔元庄 01 号" } }
```

### POST /incidents/{id}/cancel
```json
{ "reason": "user_cancelled" }
```

### POST /incidents/{id}/dispatch
服务端按辖区、车辆电量（>40%）、距离、物资匹配；返回调度单与时间线。客户端不可指定具体车辆，只能传偏好。

### GET /incidents/{id}
返回状态机：`created → dispatched → enroute → arrived → closed / cancelled`，以及时间线、参与救援力量、视频会话 ID。

## 5. 车辆与物资

### GET /vehicles?place=塔元庄村
```json
{ "items": [{ "id": "v1", "name": "塔元庄 01 号", "status": "patrol",
  "battery": 86, "eta_minutes": 2,
  "supplies": { "aed": 1, "oxygen": 1, "bandage": 2, "stretcher": 1, "kit": 1 },
  "last_inspection_at": "2026-12-01T02:00:00Z" }] }
```

### POST /vehicles/{id}/commands
```json
{ "command": "dispatch", "incident_id": "inc_...", "route": "fastest" }
```
仅调度席位可调用；低电量车辆服务端应拒绝并返回 `VEHICLE_LOW_BATTERY`。

## 6. 志愿者与任务

### GET /volunteers?place=塔元庄村&status=online|pending
### POST /volunteers/{id}/verify
```json
{ "decision": "approved", "certs": ["红十字救护员证"], "note": "" }
```
仅 `org_admin`、`region_admin`、`platform_admin` 可调用，且必须在本辖区。

### GET /tasks?place=...
### POST /tasks/{id}/accept
### POST /tasks/{id}/checkin
```json
{ "location": { "lat": 38.146, "lng": 114.571 }, "at": "2026-12-02T07:40:00Z" }
```
### POST /tasks/{id}/complete
```json
{ "hours": 0.5, "note": "已完成血压测量" }
```
服务端按签到/签退时间计算信用时长，客户端上报的 `hours` 仅作参考；重复完成返回 `CONFLICT_TASK_STATE`。

## 7. AED 与巡检

### GET /aeds?place=...
```json
{ "items": [{ "id": "v-aed-1", "name": "塔元庄村党群服务中心 AED",
  "address": "正定镇塔元庄村党群服务中心一层大厅", "hours": "24 小时可取",
  "status": "normal", "battery": 87, "electrode_expiry": "2028-06",
  "last_inspection_at": "2026-11-28", "manager": "王强" }] }
```

### POST /aeds/{id}/inspections
```json
{ "result": "normal", "items": ["device_present", "battery_ok", "electrode_ok", "access_clear"],
  "photos": ["https://.../aed-1.jpg"], "at": "2026-12-02T08:00:00Z" }
```
异常结果必须进入属地机构待办，并同步设备状态为 `fault`。

## 8. 健康档案

### GET /health
### PUT /health
```json
{ "name": "陈小满", "age": "21 岁", "blood": "O 型 Rh 阳性",
  "allergy": "青霉素过敏", "history": "无", "meds": "无", "version": 3 }
```
采用乐观锁：请求带 `If-Match: 3`，冲突返回 `409 CONFLICT_VERSION`；健康数据加密存储，日志与 URL 中不得出现明文。

## 9. 离线队列与同步

前端 `api.js` 在无后端/离线时把写操作写入 `jn_outbox_v1`，结构：

```json
{ "id": "op_...", "type": "volunteer.task.completed", "payload": {},
  "createdAt": "2026-12-02T08:00:00Z", "attempts": 0 }
```

### POST /sync/batch
```json
{ "operations": [{ "id": "op_...", "type": "volunteer.task.completed", "payload": {}, "createdAt": "..." }] }
```

返回逐条结果：

```json
{ "results": [{ "id": "op_...", "status": "applied" },
              { "id": "op_...", "status": "conflict", "code": "CONFLICT_TASK_STATE" }] }
```

规则：
- 服务端按 `id` 幂等去重，成功与永久失败都要从客户端队列移除；
- 网络错误与 5xx 保留重试，指数退避，最多 5 次；
- 状态类冲突以服务端为准，档案类冲突返回双方版本由客户端提示；
- 呼救类操作不走批量补传，必须在在线时实时提交，离线时明确提示用户拨打 120。

## 10. 安全与合规要求

- 服务端强制 RBAC + 辖区行级过滤，前端权限仅用于展示；
- 全链路 TLS，健康与联系人字段加密存储，密钥独立管理；
- 审计日志：调度、审核、导出、协议变更、健康档案访问，保留 3 年；
- 最小化采集：位置仅呼救时获取，健康档案仅授权后同步；
- 管理端独立域名或独立鉴权，禁止匿名访问；
- 所有导出文件带水印与操作人，下载链接 5 分钟过期。

## 11. 可用性与降级

- 呼救提交 P95 < 800ms，调度结果 P95 < 2s；
- 120 上游超时必须降级为“已通知属地志愿者 + 提示用户直接拨打 120”；
- 服务端不可用时，客户端保留离线急救卡与本地档案，不展示虚假“已派车”。

## 12. 前端接入步骤

1. 部署后端并配置 HTTPS 域名；
2. 在 `index.html` 加载配置：`<script>window.JJ_CONFIG={apiBase:'https://api.example.com/api/v1'}</script>`（需在 `api.js` 前）；
3. 将 `api.js` 的 `CONFIG.baseUrl` 初始化改为读取 `window.JJ_CONFIG.apiBase`；
4. 按本契约实现 `/sync/batch`、`/consent`、`/incidents` 三个接口即可打通最小闭环；
5. 打开浏览器 DevTools → Application → Service Workers，确认离线缓存生效。
