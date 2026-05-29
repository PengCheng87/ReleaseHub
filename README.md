# ReleaseHub 软件发布更新管理平台

基于飞书生态的软件全生命周期管理平台，提供版本发布、审批工作流、设备配置、缺陷关联等管理功能。

## 项目结构

```
ReleaseHub/
├── server/                  # Express REST API 服务
│   ├── index.js            # 服务入口
│   ├── config.js           # 全局配置
│   ├── middleware/          # 中间件（JWT 认证、错误处理、验证、审计日志）
│   ├── routes/             # API 路由（8 个模块）
│   ├── services/           # 业务服务（Bitable ORM、通知、模板渲染）
│   └── utils/              # 工具函数（lark-cli 封装）
├── src/                    # 旧版飞书集成模块
├── scripts/                # CLI 工具（通知、Bitable 初始化、API 测试）
├── docs/                   # 文档
└── logs/                   # 审计日志
```

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 填入飞书凭证

# 3. 启动 API 服务
npm start
# 或开发模式（自动重启）
npm run dev

# 4. 可选：初始化飞书多维表格
node scripts/init-bitable.js

# 5. 可选：发送测试通知
npm run feishu:notify -- --app "MyApp" --version "v1.0.0" --notes "修复了若干 bug"
```

## API 服务

默认运行在 `http://localhost:3000`，提供以下 REST API：

| 路由 | 说明 |
|------|------|
| `/api/health` | 健康检查 |
| `/api/auth` | 飞书 OAuth 登录 / JWT 认证 |
| `/api/releases` | 版本发布管理 + 审批工作流 + 版本对比 |
| `/api/templates` | 发布模板管理 |
| `/api/products` | 产品管理 |
| `/api/hardware` | 硬件版本管理 |
| `/api/defects` | 缺陷关联管理 |
| `/api/devices` | 设备配置管理 |
| `/api/roles` | 角色权限管理 |

完整 API 文档见 [docs/API.md](docs/API.md)。

## 环境变量

| 变量 | 说明 | 必填 |
|------|------|------|
| `FEISHU_APP_ID` | 飞书应用 App ID | 是 |
| `FEISHU_APP_SECRET` | 飞书应用 App Secret | 是 |
| `FEISHU_BITABLE_ID` | 飞书多维表格 Base ID | 否 |
| `FEISHU_DEFAULT_CHAT_ID` | 默认通知群聊 ID | 否 |
| `PORT` | 服务端口（默认 3000） | 否 |
| `JWT_SECRET` | JWT 签名密钥 | 否 |
| `CORS_ORIGIN` | 前端 CORS 源（默认 http://localhost:5173） | 否 |
| `OAUTH_REDIRECT_URI` | OAuth 回调地址 | 否 |

## NPM 脚本

```bash
npm start            # 启动 API 服务
npm run dev          # 开发模式（热重载）
npm run feishu:auth  # 飞书 CLI 登录
node scripts/init-bitable.js  # 初始化多维表格
node scripts/test-api.js      # API 测试
```

## 许可证

MIT
