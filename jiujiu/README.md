# 救在身边 · 全栈急救调度平台

一键呼救、智能派车、邻里互助的急救调度系统。包含 **Expo React Native 原生 App**、**Node.js + Express 后端**、**PostgreSQL / SQLite 双驱动数据库**，以及与后端同进程托管的 **Web 管理后台**。

所有业务数据、账号、角色权限、调度记录、通知与审计日志均落库；后台按权限点和辖区范围做服务端强制校验。

## 线上站点

| 站点 | 地址 | 说明 |
|---|---|---|
| 后端 + 管理后台 | https://37n983lc1g4c79i4awn.traesite.cn | `/api/v1`、`/admin/`、`/healthz` |

App 客户端 `API_BASE` 默认指向该站点，无需配置即可使用。

## 初始账号

| 角色 | 账号 | 密码 |
|---|---|---|
| 居民 | `13800000000` | `Citizen12345` |
| 志愿者 | `vol1@jiujiu.cn` | `Vol12345` |
| 调度员 | `dispatch@jiujiu.cn` | `Dispatch12345` |
| 平台管理员 | `admin@jiujiu.cn` | `Admin12345` |
| 区域管理员 | `region@jiujiu.cn` | `Region12345` |
| 机构管理员 | `org@jiujiu.cn` | `Org12345` |

初始账号与组织、车辆、AED、任务等主数据可在后台直接增删改；管理员也可在「系统设置 → 数据维护」清空业务流水。

## 目录结构

```
jiujiu/
├── server/                   # Node.js + Express 后端
│   ├── src/
│   │   ├── db/               # schema.sql + 初始化/种子；SQLite/PostgreSQL 同步适配层
│   │   ├── middleware/       # 认证、placeScope 辖区过滤、幂等、审计
│   │   ├── security.js       # 26 个权限点、系统角色默认授权、鉴权中间件
│   │   ├── notify.js         # 站内通知 + Expo Push 推送
│   │   ├── routes/           # auth / incidents / resources / notifications / sync
│   │   │   └── admin*.js     # 总览、事件调度、用户角色、资源、设置
│   │   ├── events.js         # SSE 实时事件（按辖区过滤）
│   │   ├── app.js            # Express 装配
│   │   └── index.js          # 入口，监听 8000
│   ├── public/admin/         # 管理后台（权限驱动 SPA）
│   └── tests/                # 15 项集成测试
├── app/                      # Expo React Native 原生端（SDK 58）
│   └── src/
│       ├── api/              # 类型化客户端 + 离线队列
│       ├── auth/             # AuthContext（SecureStore token、关怀模式）
│       ├── components/       # UI 组件库
│       ├── app/              # expo-router 路由（17 屏）
│       ├── push.ts           # 系统通知权限与 Expo Push token 注册
│       ├── theme.ts / format.ts
└── e2e/
    └── smoke.sh              # 端到端冒烟
```

## 快速开始

### 后端

```bash
cd server
npm install
npm start          # http://localhost:8000（默认 SQLite）
# PostgreSQL
DATABASE_URL='postgresql://user:pass@host:5432/db?sslmode=require' npm start
# 测试
npm test           # SQLite 15/15
npm run test:pg    # PostgreSQL（pg-mem）15/15
```

数据目录：`${TMPDIR:-/tmp}/jiujiu-data`，仅 SQLite 模式使用；PostgreSQL 模式全部写入 `DATABASE_URL` 指向的数据库。首次启动自动建表，`users` 为空时写入初始数据，之后重启不会覆盖业务数据。

### 管理后台

浏览器打开 `http://localhost:8000/admin/`（线上为 `/admin/`），使用管理员账号登录。菜单与按钮由账号权限实时裁剪，接口层再次校验，不能通过改前端绕过。

主要模块：

| 模块 | 能力 |
|---|---|
| 调度总览 | 进行中事件、今日呼救、平均响应、在线志愿者、可派车辆、AED 状态、7 日趋势、告警待办 |
| 急救事件 | 筛选/搜索、详情时间线、派车与指派志愿者、备注、结案、取消、CSV 导出 |
| 地图态势 | 高德地图显示事件/车辆/AED 真实坐标（需在系统设置填 Key） |
| 车辆与物资 | 增删改、随车物资、电量、定位更新、充电/召回指令、低电量告警 |
| 志愿者 | 资质审核、等级/证书、值守状态、服务时长 |
| 服务任务 | 发布/编辑/删除任务、报名与签到记录 |
| AED 设备 | 设备档案、巡检记录、故障告警、电极片效期 |
| 组织架构 | 多级辖区增删改、资源数量统计 |
| 用户管理 | 创建、禁用/启用、重置密码、分配角色与辖区 |
| 角色权限 | 系统角色 + 自定义角色，26 个权限点矩阵 |
| 通知中心 | 站内通知、手机推送、按辖区/角色发送 |
| 审计日志 | 操作人、动作、对象、辖区、参数，筛选与分页 |
| 系统设置 | 高德 Key、平台名称、推送开关、协议发布、数据清理 |

### 权限模型

- 每个管理接口绑定明确权限点（如 `incident.dispatch`、`user.manage`、`aed.edit`），由 `requirePermission` 在服务端校验。
- 系统角色：平台管理员（全部）、区域管理员（除角色/设置外）、机构管理员、调度员、居民、志愿者。
- 自定义角色：平台管理员可新建角色并勾选权限点；创建/编辑时不能授予自己不具备的权限。
- 数据范围：每个角色绑定辖区，`placeScope` 沿组织树向下展开；平台管理员为全平台。
- 后台侧边栏、按钮和弹窗均按当前账号权限渲染，越权请求返回 `403 FORBIDDEN_PERMISSION` / `FORBIDDEN_SCOPE`。

### 地图与通知

- **高德地图**：在「系统设置」填写高德开放平台 Web 端（JS API）Key 与安全密钥，地图页即可显示真实点位；未配置时显示配置引导。
- **站内通知**：呼救、派车、结案、志愿者审核、低电量、AED 故障、任务指派等事件都会写入通知中心。
- **手机推送**：App 登录后申请通知权限并注册 Expo Push token，服务端通过 Expo Push API 下发。Expo Go 受平台限制可能拿不到远程推送 token，此时站内通知仍完整可用；独立开发构建（EAS dev build / 正式包）可收到系统推送。

## 原生 App（Expo Go / 开发构建）

```bash
cd app
npm install
npx expo start     # Expo Go 扫码，或按 a 打开 Android 模拟器
```

- 默认直连线上后端；指向本地：`EXPO_PUBLIC_API_BASE=http://<电脑局域网IP>:8000/api/v1 npx expo start`
- 跨网段使用 `npx expo start --tunnel`
- 首页右上角「通知」进入通知中心；个人页也可进入

校验：

```bash
npx tsc --noEmit        # 0 错误
npx expo-doctor         # 18/18 通过
npx expo export --platform android --output-dir /tmp/expo-export --clear
```

## 关键架构

- **认证**：scrypt 加盐；32 字节随机 token，DB 存 SHA-256；Bearer / `?token=` / `jj_admin` cookie 三种来源。
- **权限**：`permissions` / `role_permissions` / `roles` 三表 + 自定义角色；`platform_admin` 全量放行，其余按权限点并集计算。
- **辖区隔离**：`placeScope` 内存展开组织子树（SQLite/PostgreSQL 行为一致），`canPlace` 做行级过滤。
- **状态机**：事件 `created → dispatched → enroute → arrived → closed/cancelled`；任务 `open → accepted → checked_in → completed`。
- **幂等**：写接口支持 `X-Idempotency-Key`，存 `sync_ops` 回放；SSE `/api/v1/events?token=`。
- **通知**：通知与送达记录先落库，再异步调用 Expo Push；推送失败只记状态，不影响业务。
- **数据库双驱动**：设置 `DATABASE_URL` 时使用 PostgreSQL（worker_threads 同步适配层）；否则使用 SQLite（better-sqlite3，ABI 不匹配自动降级 sql.js）。

## 已知边界

- 无法在本环境产出签名 APK / IPA，需 `npx eas-cli@latest build`（EAS 云构建）。
- Expo Go 不支持 Android 远程推送，系统推送需开发构建或正式包；站内通知不受影响。
- 高德地图需要自行申请 Web 端 Key 并在后台配置。
- 真实 120 指挥中心、短信网关、视频通话、可穿戴硬件暂无公开对接凭证，接口与数据模型已预留，未接入前不会伪造外部调用结果。
- 线上默认使用阿里云 RDS PostgreSQL（`DATABASE_URL` 由部署运行时注入），已开启 SSL（`sslmode=require`，TLSv1.3）。
