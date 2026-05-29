/**
 * 统一错误处理中间件
 */

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || '服务器内部错误';

  console.error(`[ERROR] ${code}: ${message}`, err.stack || '');

  res.status(statusCode).json({
    ok: false,
    error: { code, message },
  });
}

module.exports = { AppError, errorHandler };
