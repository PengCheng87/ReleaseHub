/**
 * JWT 认证 + RBAC 中间件
 *
 * 角色体系（PRD v1.8 定义）：
 *   系统管理员      ROLE_ADMIN            — 全部权限
 *   序列号管理员    ROLE_SERIAL_ADMIN     — 序列号管理
 *   系统工程师      ROLE_SYSTEM_ENGINEER  — 审批发布、硬件版本管理
 *   软件测试工程师  ROLE_TEST_ENGINEER    — 发布版本
 *   工艺人员        ROLE_PROCESS          — 查看发布信息
 *   用服人员        ROLE_FIELD_SERVICE    — 维护设备
 *   用服负责人      ROLE_FIELD_LEAD       — 审批用服变更
 */

const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('./error');

const ROLES = {
  ADMIN: 'ROLE_ADMIN',
  SERIAL_ADMIN: 'ROLE_SERIAL_ADMIN',
  SYSTEM_ENGINEER: 'ROLE_SYSTEM_ENGINEER',
  TEST_ENGINEER: 'ROLE_TEST_ENGINEER',
  PROCESS: 'ROLE_PROCESS',
  FIELD_SERVICE: 'ROLE_FIELD_SERVICE',
  FIELD_LEAD: 'ROLE_FIELD_LEAD',
};

// PRD 角色中文名映射
const ROLE_NAMES = {
  ROLE_ADMIN: '系统管理员',
  ROLE_SERIAL_ADMIN: '序列号管理员',
  ROLE_SYSTEM_ENGINEER: '系统工程师',
  ROLE_TEST_ENGINEER: '软件测试工程师',
  ROLE_PROCESS: '工艺人员',
  ROLE_FIELD_SERVICE: '用服人员',
  ROLE_FIELD_LEAD: '用服负责人',
};

// 角色层级（数字越大权限越高）
const ROLE_HIERARCHY = {
  ROLE_FIELD_SERVICE: 1,
  ROLE_PROCESS: 1,
  ROLE_TEST_ENGINEER: 2,
  ROLE_SERIAL_ADMIN: 3,
  ROLE_SYSTEM_ENGINEER: 3,
  ROLE_FIELD_LEAD: 3,
  ROLE_ADMIN: 10,
};

/**
 * 生成 JWT token
 */
function generateToken(payload, expiresIn = '7d') {
  return jwt.sign(payload, config.jwtSecret, { expiresIn });
}

/**
 * 验证 JWT token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch (err) {
    return null;
  }
}

/**
 * JWT 认证中间件
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return next(new AppError('缺少授权令牌', 401, 'MISSING_TOKEN'));
  }

  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('无效的授权令牌格式', 401, 'INVALID_TOKEN_FORMAT'));
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return next(new AppError('令牌已过期或无效', 401, 'INVALID_TOKEN'));
  }

  req.user = decoded;
  next();
}

/**
 * 角色检查中间件工厂
 * 允许指定多个角色，满足任一即可
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('未认证', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('权限不足，需要角色: ' + roles.map(r => ROLE_NAMES[r] || r).join(', '), 403, 'FORBIDDEN'));
    }
    next();
  };
}

/**
 * 角色层级检查 — 要求用户角色层级 >= 目标层级
 */
function requireLevel(minLevel) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('未认证', 401, 'UNAUTHORIZED'));
    }
    const level = ROLE_HIERARCHY[req.user.role] || 0;
    if (level < minLevel) {
      return next(new AppError('权限不足', 403, 'FORBIDDEN'));
    }
    next();
  };
}

module.exports = {
  ROLES,
  ROLE_NAMES,
  generateToken,
  verifyToken,
  authMiddleware,
  requireRole,
  requireLevel,
};
