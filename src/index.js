/**
 * ReleaseHub - 发布更新管理平台入口
 *
 * 后续扩展：
 *   - REST API 服务（Express/Fastify）
 *   - 版本管理数据库
 *   - 更新检查端点（供客户端调用）
 *   - Web 管理面板
 */

const { getConfig } = require('./feishu');

console.log(`
╔══════════════════════════════════════╗
║        ReleaseHub v0.1.0             ║
║     软件发布更新管理平台              ║
╚══════════════════════════════════════╝
`);

const feishuCfg = getConfig();
console.log('飞书集成状态：', feishuCfg.appId ? '✅ 已配置' : '⏳ 未配置');
if (feishuCfg.defaultChatId) console.log('默认通知群聊：', feishuCfg.defaultChatId);
console.log('');
console.log('使用 `node scripts/feishu-notify.js --help` 发送发布通知');
console.log('');
