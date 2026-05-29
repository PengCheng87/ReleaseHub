/**
 * ReleaseHub 配置
 * 优先级：环境变量 > .env 文件 > 默认值
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  feishu: {
    appId: process.env.FEISHU_APP_ID || '',
    appSecret: process.env.FEISHU_APP_SECRET || '',
  },
  bitable: {
    baseId: process.env.FEISHU_BITABLE_ID || '',
  },
  oauth: {
    redirectUri: process.env.OAUTH_REDIRECT_URI || 'http://localhost:3000/api/auth/callback',
  },
  jwtSecret: process.env.JWT_SECRET || 'release-hub-dev-secret',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

module.exports = config;
