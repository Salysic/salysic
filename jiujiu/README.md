# 救在身边 · 全栈急救调度平台

一键呼救、智能派车、邻里互助的急救调度系统。包含 **Expo React Native 原生 App**、**Node.js + Express + SQLite 后端**，以及与后端同进程托管的 **Web 管理后台**。

> 真实 120 / 短信 / 视频 / BLE 均为**模拟**实现，界面已标注。地图为归一化示意图。

## 线上站点

| 站点 | 地址 | 说明 |
|---|---|---|
| 全栈后端 + 管理后台 | https://37n983lc1g4c79i4awn.traesite.cn | `/api/v1`、`/admin/`、`/healthz` |
| 静态演示页 | https://37n7cxa8xa2s4rknlhr.traesite.cn | 产品介绍 Demo |

App 客户端 `API_BASE` 默认即指向全栈站，无需配置即可体验。

## 演示账号

| 角色 | 账号 | 密码 |
|---|---|---|
| 居民 | `13800000000` | `Citizen12345` |
| 志愿者 | `vol1@jiujiu.cn` | `Vol12345` |
| 调度员 | `dispatch@jiujiu.cn` | `Dispatch12345` |
| 管理员 | `admin@jiujiu.cn` | `Admin12345` |
| 区域 / 机构 | `region@jiujiu.cn` / `org@jiujiu.cn` | `Region12345` / `Org12345` |

## 目录结构

```
jiujiu/
├── server/                 # Node.js + Express + SQLite 后端
│   ├── src/
│   │   ├── db/             # schema.sql + 初始化/种子；SQLite 与 PostgreSQL 同步适配层
│   │   ├── middleware/     # 认证、RBAC、placeScope 行级过滤、幂等、审计
│   │   ├── routes/         # auth / incidents / profile / resources / sync / admin
│   │   ├── events.js       # SSE 事件总线（按 canPlace 过滤）
│   │   ├── app.js          # Express 装配
│   │   └── index.js        # 入口，监听 8000
│   ├── public/admin/       # 管理后台静态页（index.html + admin.js）
│   └── tests/              # 9 项集成测试
├── app/                    # Expo React Native 原生端（SDK 58）
│   └── src/
│       ├── api/            # 类型化客户端 + 离线操作队列
│       ├── auth/           # AuthContext（SecureStore 存 token、关怀模式偏好）
│       ├── components/     # UI 组件库（Screen/Card/Button/Badge/Field…）
│       ├── app/            # expo-router 路由（16 屏）
│       ├── theme.ts        # 配色/间距/字号
│       └── format.ts       # 状态/时间格式化
└── e2e/
    └── smoke.sh            # 端到端冒烟（health→登录→同意→建单→详情→admin）
```

## 快速开始

### 后端

```bash
cd server
npm install
npm start          # 监听 http://localhost:8000（默认 SQLite）
# 使用 PostgreSQL
DATABASE_URL='postgresql://user:pass@host:5432/db?sslmode=require' npm start
# 测试
npm test           # SQLite 9/9 集成测试
npm run test:pg    # PostgreSQL（pg-mem）9/9 集成测试
```

数据目录：`${TMPDIR:-/tmp}/jiujiu-data`，仅 SQLite 模式使用；PostgreSQL 模式全部写入 `DATABASE_URL` 指向的数据库。
首次启动会自动执行 `schema.sql` 并在 `users` 为空时写入种子数据，之后重启不会覆盖业务数据。

### 原生 App（Expo Go）

```bash
cd app
npm install
npx expo start     # 用 Expo Go 扫码，或按 a 开 Android 模拟器
```

- 默认直连线上后端；如需指向本地 server：`EXPO_PUBLIC_API_BASE=http://<电脑局域网IP>:8000/api/v1 npx expo start`
- 手机与电脑不在同一网段时使用 `npx expo start --tunnel`
- 手机安装 Expo Go 后扫码即可，无需打包 APK

校验：

```bash
npx tsc --noEmit        # 类型检查（应为 0 错误）
npx expo-doctor         # 依赖/配置体检（18/18 通过）
npx expo export --platform android --output-dir /tmp/expo-export --clear   # 打包校验
```

## 关键架构

- **认证**：scrypt 加盐；32 字节随机 token，DB 存 SHA-256；Bearer / `?token=` / `jj_admin` cookie 三种来源。
- **RBAC**：`placeScope` 递归子树（内存向下展开，SQLite/PostgreSQL 一致），`platform_admin` 返回 null（全量），`canPlace` 行级过滤。
- **状态机**：事件 `created → dispatched → enroute → arrived → closed/cancelled`；任务 `open → accepted → checked_in → completed`。
- **幂等**：写接口支持 `X-Idempotency-Key`，存 `sync_ops` 回放；SSE `/api/v1/events?token=`。
- **数据库双驱动**：设置 `DATABASE_URL` 时使用 PostgreSQL（worker_threads 同步适配层，路由代码无需改动）；未设置时使用本地 SQLite（better-sqlite3，ABI 不匹配自动降级 sql.js）。

## 已知边界

- 无法在本环境产出签名 APK / IPA，需 `npx eas-cli build`（EAS 云构建）。
- 线上默认使用阿里云 RDS PostgreSQL（`DATABASE_URL` 由部署运行时环境注入）；本地未设置时退回 SQLite，数据位于 TMPDIR，重启回到种子数据。
- RDS PostgreSQL 已开启 SSL 链路加密，线上使用 `sslmode=require`（TLSv1.3）；如需校验服务端证书可改为 `verify-full` 并挂载 CA 证书。
- 真实 120 / 短信 / 视频 / BLE 未接入，相关流程为模拟。
- 地图为归一化示意图，未接入原生地图 SDK。
