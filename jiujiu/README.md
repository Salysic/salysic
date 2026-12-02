# 救在身边 · 实时急救平台

真实全栈版本：Expo 原生端 + Node.js API + SQLite + Web 管理后台。

- 后端 / 管理后台：https://37n983lc1g4c79i4awn.traesite.cn
- 管理后台：https://37n983lc1g4c79i4awn.traesite.cn/admin/
- 原高保真演示站（保留）：https://37n7cxa8xa2s4rknlhr.traesite.cn

## 目录

```
server/          Node.js 20 + Express + SQLite（better-sqlite3，失败自动降级 sql.js）
  src/routes/    认证、健康、呼救、车辆、志愿者、任务、AED、同步、后台
  public/admin/  真实 API 驱动的管理后台
  tests/         9 项接口集成测试
app/             Expo React Native（TypeScript，Expo Router）
  src/app/       登录、首页、地图、车队、学习、我的、事件、志愿者、AED、健康等
e2e/smoke.sh     生产环境冒烟脚本
```

## 演示账号

| 角色 | 账号 | 密码 |
|---|---|---|
| 平台管理员 | admin@jiujiu.cn | Admin12345 |
| 区域管理员 | region@jiujiu.cn | Region12345 |
| 机构管理员 | org@jiujiu.cn | Org12345 |
| 调度员 | dispatch@jiujiu.cn | Dispatch12345 |
| 居民 | 13800000000 或 chen@jiujiu.cn | Citizen12345 |
| 志愿者 | vol1@jiujiu.cn | Vol12345 |

## 启动服务端

```bash
cd server
npm install
npm test
npm start          # 默认 8000 端口，读取 PORT
```

健康检查：`GET /healthz`；接口前缀：`/api/v1`。

## 启动原生端（Expo Go）

```bash
cd app
npm install
EXPO_PUBLIC_API_BASE=https://37n983lc1g4c79i4awn.traesite.cn/api/v1 npx expo start
```

手机安装 Expo Go（需支持 Expo SDK 58），扫描终端二维码即可。手机与电脑需在同一网络；如使用局域网后端，把 `EXPO_PUBLIC_API_BASE` 换成电脑的局域网地址。默认已指向线上后端，可直接体验登录、呼救、派车、志愿者任务与 AED 巡检。

本地验证命令：

```bash
cd app
npx tsc --noEmit          # 类型检查
npx expo-doctor           # 18 项配置检查
npx expo export --platform android --output-dir /tmp/expo-export   # 打包校验
```

无法在本环境产出签名 APK/IPA；需要安装包时使用 EAS：

```bash
npx eas-cli build --platform android --profile preview
```

## 关键接口

- `POST /api/v1/auth/register|login`：手机号或邮箱 + 密码，Bearer Token
- `POST /api/v1/incidents`：呼救建单，自动匹配最近且电量 >40% 的车辆
- `GET /api/v1/incidents/:id`：状态与时间线
- `GET /api/v1/events`：SSE 实时事件（`?token=`）
- `POST /api/v1/sync/batch`：离线队列幂等补传
- `GET /api/v1/admin/overview`：后台总览

## 已知边界

- 生产平台文件系统为临时目录，SQLite 数据实例重启后会回到种子数据；正式上线需接 PostgreSQL 等外部持久化。
- 真实 120 对接、短信、视频通话、BLE 手环未接入，界面中均标注“模拟”。
- 地图为示意图，不依赖 Google Maps Key。
