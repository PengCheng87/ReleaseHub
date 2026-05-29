/**
 * 请求验证工具
 *
 * 提供声明式请求体验证，支持必填字段校验和枚举值校验。
 */

const { AppError } = require('./error');

/**
 * 验证请求体中的必填字段
 *
 * @param {string[]} required - 必填字段名列表
 * @returns {function} Express 中间件
 */
function requireFields(...required) {
  return (req, _res, next) => {
    const missing = required.filter(f => !req.body[f] && req.body[f] !== 0);
    if (missing.length) {
      return next(new AppError(
        `缺少必填字段: ${missing.join(', ')}`,
        400,
        'VALIDATION_ERROR',
      ));
    }
    next();
  };
}

/**
 * 验证字段值必须在允许的枚举范围内
 *
 * @param {string} field - 字段名
 * @param {string[]} allowed - 允许的值列表
 * @returns {function} Express 中间件
 */
function fieldIn(field, allowed) {
  return (req, _res, next) => {
    if (req.body[field] && !allowed.includes(req.body[field])) {
      return next(new AppError(
        `字段 "${field}" 的值无效，允许的值: ${allowed.join(', ')}`,
        400,
        'VALIDATION_ERROR',
      ));
    }
    next();
  };
}

/**
 * 验证字段为合法 URL
 *
 * @param {string} field - 字段名
 * @returns {function} Express 中间件
 */
function fieldIsUrl(field) {
  return (req, _res, next) => {
    const val = req.body[field];
    if (val) {
      try {
        new URL(val);
      } catch (_) {
        return next(new AppError(`字段 "${field}" 不是合法的 URL`, 400, 'VALIDATION_ERROR'));
      }
    }
    next();
  };
}

module.exports = { requireFields, fieldIn, fieldIsUrl };
