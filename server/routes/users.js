/**
 * 用户管理 API 路由
 *
 * 用户数据基于飞书 OAuth 自动同步，管理员在此管理角色分配和账号状态。
 * 存储方式：本地 JSON 文件（可迁移至 Bitable）
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const { authMiddleware, requireRole, ROLES, ROLE_NAMES, generateToken } = require('../middleware/auth');
const { AppError } = require('../middleware/error');

const router = express.Router();
const USERS_FILE = path.join(__dirname, '..', '..', 'data', 'users.json');

// 确保数据目录存在
const DATA_DIR = path.dirname(USERS_FILE);
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * 读取用户数据
 */
function readUsers() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
    }
  } catch (_) { /* ignore */ }
  return [];
}

/**
 * 写入用户数据
 */
function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
}

/**
 * GET /api/users - 用户列表（仅系统管理员）
 */
router.get('/', authMiddleware, requireRole(ROLES.ADMIN), (req, res) => {
  const { keyword, role, status } = req.query;
  let users = readUsers();

  if (keyword) {
    const kw = keyword.toLowerCase();
    users = users.filter(u => u.name?.toLowerCase().includes(kw) || u.openId?.toLowerCase().includes(kw) || u.email?.toLowerCase().includes(kw));
  }
  if (role) users = users.filter(u => u.role === role);
  if (status) users = users.filter(u => u.status === status);

  res.json({
    ok: true,
    data: users.map(u => ({
      openId: u.openId,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      role: u.role,
      roleName: ROLE_NAMES[u.role] || u.role,
      status: u.status || '启用',
      department: u.department || '',
      createdAt: u.createdAt,
    })),
  });
});

/**
 * GET /api/users/:openId - 用户详情
 */
router.get('/:openId', authMiddleware, requireRole(ROLES.ADMIN), (req, res) => {
  const users = readUsers();
  const user = users.find(u => u.openId === req.params.openId);
  if (!user) throw new AppError('用户不存在', 404, 'NOT_FOUND');

  res.json({
    ok: true,
    data: {
      openId: user.openId,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      role: user.role,
      roleName: ROLE_NAMES[user.role] || user.role,
      status: user.status || '启用',
      department: user.department || '',
      createdAt: user.createdAt,
    },
  });
});

/**
 * PUT /api/users/:openId/role - 更新用户角色
 */
router.put('/:openId/role', authMiddleware, requireRole(ROLES.ADMIN), (req, res) => {
  const { role } = req.body;
  if (!role || !ROLE_NAMES[role]) {
    throw new AppError('无效的角色编码', 400, 'VALIDATION_ERROR');
  }

  const users = readUsers();
  const idx = users.findIndex(u => u.openId === req.params.openId);
  if (idx === -1) throw new AppError('用户不存在', 404, 'NOT_FOUND');

  users[idx].role = role;
  writeUsers(users);

  res.json({ ok: true, message: '角色更新成功' });
});

/**
 * PUT /api/users/:openId/status - 启用/禁用用户
 */
router.put('/:openId/status', authMiddleware, requireRole(ROLES.ADMIN), (req, res) => {
  const { status } = req.body;
  if (!['启用', '禁用'].includes(status)) {
    throw new AppError('状态值无效，仅支持"启用"或"禁用"', 400, 'VALIDATION_ERROR');
  }

  const users = readUsers();
  const idx = users.findIndex(u => u.openId === req.params.openId);
  if (idx === -1) throw new AppError('用户不存在', 404, 'NOT_FOUND');

  users[idx].status = status;
  writeUsers(users);

  res.json({ ok: true, message: status === '禁用' ? '用户已禁用' : '用户已启用' });
});

// 暴露给 auth route 用于同步飞书用户
router.syncUser = function (userData) {
  const users = readUsers();
  const existing = users.find(u => u.openId === userData.openId);
  if (existing) {
    Object.assign(existing, userData, { updatedAt: new Date().toISOString() });
  } else {
    users.push({ ...userData, status: '启用', createdAt: new Date().toISOString() });
  }
  writeUsers(users);
};

module.exports = router;
