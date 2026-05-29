/**
 * Express 服务入口
 */

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { errorHandler } = require('./middleware/error');
const { auditLogger } = require('./middleware/audit');

const app = express();

// 中间件
app.use(helmet({ contentSecurityPolicy: false })); // 允许前端内联脚本
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(auditLogger);

// 静态文件 — 前端 SPA
app.use(express.static(path.join(__dirname, '..', 'public')));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// 路由挂载
app.use('/api/auth', require('./routes/auth'));
app.use('/api/releases', require('./routes/releases'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/products', require('./routes/products'));
app.use('/api/hardware', require('./routes/hardware'));
app.use('/api/defects', require('./routes/defects'));
app.use('/api/devices', require('./routes/devices'));
app.use('/api/roles', require('./routes/roles'));
app.use('/api/users', require('./routes/users'));
app.use('/api/serials', require('./routes/serials'));

// 错误处理
app.use(errorHandler);

// 启动服务
const port = config.port;
app.listen(port, () => {
  console.log(`\n  🚀 ReleaseHub API 服务运行中`);
  console.log(`  📡 http://localhost:${port}`);
  console.log(`  📋 健康检查: http://localhost:${port}/api/health`);
  console.log(`  🔐 登录: http://localhost:${port}/api/auth/login\n`);
});
