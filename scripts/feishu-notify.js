#!/usr/bin/env node

/**
 * 飞书发布通知脚本
 *
 * 用法：
 *   node scripts/feishu-notify.js \
 *     --app "MyApp" \
 *     --version "v1.2.0" \
 *     --channel "stable" \
 *     --platform "Windows" \
 *     --notes "更新说明" \
 *     --download "https://..." \
 *     --publisher "张三"
 *
 * 环境变量：
 *   FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_DEFAULT_CHAT_ID, FEISHU_ENABLED
 */

const path = require('path');

// 加载 .env
try {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
} catch (_) {
  // dotenv 未安装时跳过
}

const { notifyRelease } = require('../src/feishu');

function parseArgs() {
  const args = process.argv.slice(2);
  const map = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].replace(/^--/, '');
      const val = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
      map[key] = val;
    }
  }
  return map;
}

function main() {
  const args = parseArgs();

  if (args.help || args.h) {
    console.log(`
用法: node scripts/feishu-notify.js [选项]

选项:
  --app <name>        应用名称（必填）
  --version <ver>     版本号（必填）
  --notes <text>      更新说明（必填）
  --channel <name>    发布渠道 (stable/beta/alpha)
  --platform <name>   平台 (Windows/macOS/Linux)
  --download <url>    下载链接
  --publisher <name>  发布人
  --chat-id <id>      群聊 ID（覆盖 FEISHU_DEFAULT_CHAT_ID）
  --help              显示此帮助
`);
    process.exit(0);
  }

  if (!args.app || !args.version || !args.notes) {
    console.error('错误：--app, --version, --notes 为必填参数');
    console.error('使用 --help 查看帮助');
    process.exit(1);
  }

  const release = {
    app: args.app,
    name: args.version,
    channel: args.channel || 'stable',
    platform: args.platform || '',
    notes: args.notes.replace(/\\n/g, '\n'),
    downloadUrl: args.download || '',
    publisher: args.publisher || '',
  };

  notifyRelease(release, args['chat-id'])
    .then((result) => {
      process.exit(result.ok ? 0 : 1);
    })
    .catch((err) => {
      console.error('发送失败:', err.message);
      process.exit(1);
    });
}

main();
