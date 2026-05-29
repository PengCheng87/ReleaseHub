# ReleaseHub 开发指南

## 项目快速开始

### 1. 环境要求
- Node.js >= 16.0.0
- npm 或 yarn
- 飞书开放平台应用（已创建 App ID/App Secret）

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 填入配置
```

必需配置：
- `FEISHU_APP_ID` - 飞书应用 ID
- `FEISHU_APP_SECRET` - 飞书应用密钥

可选配置：
- `PORT` - API 服务端口（默认 3000）
- `CORS_ORIGIN` - 前端允许源（默认 http://localhost:5173）
- `JWT_SECRET` - JWT 签名密钥（默认 release-hub-dev-secret）

### 4. 初始化飞书多维表格

```bash
npm run feishu:auth  # 先完成飞书授权
node scripts/init-bitable.js
```

此命令会自动在飞书创建：
- 软件版本发布表
- 发布模板表
- 用户权限表（可选）

完成后会自动更新 `.env` 文件中的 `FEISHU_BITABLE_ID`。

### 5. 启动服务

```bash
npm run start
# 或开发模式
npm run dev
```

API 服务将运行在 `http://localhost:3000`

---

## 项目结构

```
server/
├── config.js                  # 全局配置
├── index.js                   # Express 服务入口
├── middleware/
│   ├── auth.js               # JWT 认证中间件
│   ├── error.js              # 统一错误处理
│   ├── validate.js           # 请求体验证工具
│   └── audit.js              # 操作审计日志
├── routes/
│   ├── auth.js               # 飞书 OAuth + JWT 认证
│   ├── releases.js           # 版本管理 API + 审批工作流 + 版本对比
│   ├── templates.js          # 模板管理 API
│   ├── products.js           # 产品管理 API
│   ├── hardware.js           # 硬件版本管理 API
│   ├── defects.js            # 缺陷关联 API
│   ├── devices.js            # 设备配置 API
│   └── roles.js              # 角色权限 API
├── services/
│   ├── bitable.js            # 飞书多维表格 ORM
│   ├── notify.js             # 飞书通知服务
│   └── template.js           # 模板渲染引擎
├── utils/
│   └── lark-cli.js           # lark-cli 安全调用封装
└── repositories/
    └── .gitkeep              # 数据访问层（预留）

src/
├── index.js                  # CLI 入口
└── feishu.js                 # 飞书集成核心模块（旧版）

scripts/
├── feishu-notify.js          # 发布通知 CLI 脚本
├── init-bitable.js           # 多维表格初始化
└── test-api.js               # API 测试脚本

---

## 核心模块说明

### 认证中间件 (`server/middleware/auth.js`)

提供 JWT token 的生成、验证和权限检查：

```javascript
const { authMiddleware, requireRole, generateToken } = require('./middleware/auth');

// 使用认证中间件
router.get('/protected', authMiddleware, (req, res) => {
  console.log(req.user); // { openId, name, avatar, role }
  res.json({ ok: true });
});

// 使用角色检查
router.post('/admin', requireRole('admin'), (req, res) => {
  res.json({ ok: true });
});

// 生成 token
const token = generateToken({ 
  openId: 'ou_xxx', 
  name: '张三', 
  avatar: 'https://...',
  role: 'admin' 
});
```

### BitableRepository (`server/services/bitable.js`)

飞书多维表格操作的 ORM：

```javascript
const { BitableRepository } = require('./services/bitable');
const repo = new BitableRepository('baseId', 'tableId');

// 列表查询
const result = await repo.list({ pageSize: 20, pageToken: 'xxx' });
// { ok: true, data: { records: [...], pageToken, total } }

// 创建记录
const created = await repo.create({ 
  '字段名': 'value',
  '另一个字段': 'another value'
});
// { ok: true, data: { recordId: 'rec_xxx' } }

// 更新记录
const updated = await repo.update('rec_xxx', { '字段名': 'new value' });

// 删除记录
const deleted = await repo.delete('rec_xxx');

// 搜索
const searched = await repo.search('keyword', ['字段1', '字段2']);
```

### 飞书集成 (`src/feishu.js`)

发送发布通知到飞书：

```javascript
const { notifyRelease } = require('./src/feishu');

await notifyRelease({
  name: 'MyApp',
  app: 'MyApp',
  version: 'v1.2.0',
  channel: 'stable',
  platform: 'Windows',
  notes: '修复了若干 bug',
  downloadUrl: 'https://...',
  publisher: '张三'
}, 'oc_chat_id');
```

---

## API 使用示例

### 1. 用户登录流程

```javascript
// 前端获取登录 URL
const loginRes = await fetch('http://localhost:3000/api/auth/login');
const { url } = await loginRes.json();
window.location.href = url;

// 用户登录后飞书重定向到 /api/auth/callback?code=xxx
// 后端返回 JWT token

// 前端保存 token 并在后续请求中使用
localStorage.setItem('token', token);

// 获取当前用户信息
const meRes = await fetch('http://localhost:3000/api/auth/me', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const { user } = await meRes.json();
```

### 2. 创建新发布

```javascript
const release = {
  name: 'DataSync Pro',
  version: 'v2.0.0',
  channel: 'stable',
  platform: 'Windows',
  notes: '新增 WebDAV 支持\n优化同步性能',
  downloadUrl: 'https://releases.example.com/v2.0.0',
  publisher: '李四'
};

const res = await fetch('http://localhost:3000/api/releases', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(release)
});

const { recordId } = await res.json();
console.log('创建成功:', recordId);
```

### 3. 查询发布列表

```javascript
// 分页查询
const res = await fetch('http://localhost:3000/api/releases?pageSize=10', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const { records, pageToken } = await res.json();

// 搜索
const searchRes = await fetch('http://localhost:3000/api/releases?keyword=bug', {
  headers: { 'Authorization': `Bearer ${token}` }
});
```

---

## 常见开发任务

### 添加新的 API 路由

1. 在 `server/routes/` 创建路由文件
2. 使用 `authMiddleware` 和 `requireRole` 进行权限控制
3. 在 `server/index.js` 中挂载路由

```javascript
// server/routes/myfeature.js
const express = require('express');
const { authMiddleware, requireRole } = require('../middleware/auth');
const router = express.Router();

router.get('/', authMiddleware, async (req, res, next) => {
  try {
    // 处理请求
    res.json({ ok: true, data: {} });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

### 与飞书多维表格交互

```javascript
const { BitableRepository } = require('../services/bitable');

// 创建仓库实例
const repo = new BitableRepository(baseId, tableId);

// 创建记录时注意字段名必须与多维表格中的字段名完全匹配
const result = await repo.create({
  '软件型号及名称': 'MyApp',
  '发布版本': 'v1.0.0',
  '发布渠道': 'stable'
});
```

### 错误处理

使用 `AppError` 类统一处理错误：

```javascript
const { AppError } = require('../middleware/error');

throw new AppError(
  '找不到用户',      // 错误消息
  404,              // HTTP 状态码
  'USER_NOT_FOUND'  // 错误代码
);
```

---

## 测试

### 使用 curl 测试 API

```bash
# 获取登录 URL
curl http://localhost:3000/api/auth/login

# 获取当前用户（需要 token）
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3000/api/auth/me

# 创建发布
curl -X POST http://localhost:3000/api/releases \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "TestApp",
    "version": "v1.0.0",
    "notes": "Initial release"
  }'
```

### 使用 Postman

1. 从 `/api/auth/login` 获取登录 URL
2. 在浏览器中打开 URL 完成飞书登录
3. 从飞书回调 URL 中提取 token
4. 在 Postman 中设置 `Authorization: Bearer {token}`
5. 测试各个 API 端点

---

## 常见问题

### Q: lark-cli 命令找不到？
A: 确保已运行 `npm install`，或全局安装 `npm install -g @larksuite/cli`

### Q: 飞书登录失败？
A: 检查 `FEISHU_APP_ID` 和 `FEISHU_APP_SECRET` 是否正确，且应用已在飞书开放平台配置

### Q: JWT token 过期了怎么办？
A: 使用 `/api/auth/refresh` 端点刷新 token，或重新登录

### Q: 如何修改用户角色？
A: 在飞书多维表格"用户权限表"中修改，或通过扩展 API 支持

---

## 下一步改进

- [x] 实现缺陷管理集成（Jira/Tapd）
- [x] 添加发布审批工作流
- [x] 实现硬件版本关联
- [x] 支持消息模板变量替换
- [x] 添加操作审计日志
- [x] 实现版本对比功能
- [ ] 支持客户端自动检查更新
- [ ] 搭建前端管理面板（Vue / React）
- [ ] 完善单元测试和集成测试

---

## 许可证

MIT
