/**
 * 飞书 OAuth 认证路由
 */

const express = require('express');
const config = require('../config');
const { AppError } = require('../middleware/error');
const { generateToken, verifyToken, authMiddleware, ROLES } = require('../middleware/auth');
const usersRouter = require('./users');
const { lark } = require('../utils/lark-cli');

const router = express.Router();

/**
 * 获取飞书登录 URL
 */
router.get('/login', (req, res) => {
  const url = `https://accounts.feishu.cn/open-apis/authen/v1/authorize`
    + `?app_id=${config.feishu.appId}`
    + `&redirect_uri=${encodeURIComponent(config.oauth.redirectUri)}`;
  res.json({ ok: true, data: { url } });
});

/**
 * OAuth 回调处理
 */
router.get('/callback', async (req, res, next) => {
  try {
    const { code } = req.query;
    if (!code) throw new AppError('缺少授权码', 400, 'MISSING_CODE');

    // 通过 lark-cli 获取飞书 access token（使用数组参数避免 shell 注入）
    const body = {
      grant_type: 'authorization_code',
      code,
      app_id: config.feishu.appId,
      app_secret: config.feishu.appSecret,
    };
    const result = lark([
      'api', 'POST', '/open-apis/authen/v2/oauth/token',
      '--data', JSON.stringify(body),
    ]);

    if (!result.ok) throw new AppError('Token 获取失败', 401, 'TOKEN_ERROR');

    const tokenData = result.data;
    const { open_id, name, avatar_url } = tokenData;

    // 同步用户到本地用户库
    usersRouter.syncUser({
      openId: open_id,
      name,
      avatar: avatar_url,
      role: ROLES.PROCESS,
    });

    // 生成 JWT token — 初始角色为工艺人员（只读），由管理员后续调整
    const jwtToken = generateToken({
      openId: open_id,
      name,
      avatar: avatar_url,
      role: ROLES.PROCESS,
    });

    // 返回 JWT token 供前端使用
    res.json({
      ok: true,
      data: {
        token: jwtToken,
        user: {
          openId: open_id,
          name,
          avatar: avatar_url,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 获取当前用户信息
 */
router.get('/me', authMiddleware, (req, res) => {
  res.json({
    ok: true,
    data: {
      user: req.user,
    },
  });
});

/**
 * 刷新 JWT token
 */
router.post('/refresh', (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) throw new AppError('缺少 token', 400, 'MISSING_TOKEN');

    const decoded = verifyToken(token);
    if (!decoded) throw new AppError('token 无效或已过期', 401, 'INVALID_TOKEN');

    const newToken = generateToken({
      openId: decoded.openId,
      name: decoded.name,
      avatar: decoded.avatar,
      role: decoded.role,
    });

    res.json({
      ok: true,
      data: { token: newToken },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 登出（客户端清空 token）
 */
router.post('/logout', authMiddleware, (req, res) => {
  res.json({ ok: true, message: '已登出' });
});

module.exports = router;