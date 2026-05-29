/**
 * 操作审计日志中间件
 *
 * 自动记录所有需要认证的 API 操作到审计日志。
 * 日志输出到控制台，可扩展为写入数据库或文件。
 */

const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const AUDIT_LOG = path.join(LOG_DIR, 'audit.log');

// 确保日志目录存在
try {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
} catch (_) { /* 无权限写入时静默降级 */ }

/**
 * 审计日志条目结构
 */
function formatEntry(req, statusCode) {
  const user = req.user || { openId: 'anonymous', name: 'anonymous' };
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    method: req.method,
    path: req.originalUrl,
    status: statusCode,
    user: { openId: user.openId, name: user.name },
    ip: req.ip || req.connection?.remoteAddress,
    userAgent: req.get('user-agent') || '',
  }) + '\n';
}

/**
 * 审计日志中间件 — 只在有认证用户时记录
 */
function auditLogger(req, res, next) {
  const originalEnd = res.end.bind(res);

  // 只记录需要认证的请求（有 req.user 的）
  res.end = function (...args) {
    if (req.user) {
      try {
        fs.appendFileSync(AUDIT_LOG, formatEntry(req, res.statusCode), 'utf-8');
      } catch (_) {
        // 日志写入失败不应影响主流程
      }
    }
    originalEnd(...args);
  };

  next();
}

module.exports = { auditLogger };
