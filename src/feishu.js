/**
 * 飞书集成模块 - ReleaseHub 发布通知
 *
 * 使用 @larksuite/cli 和飞书开放 API 发送发布更新通知到飞书群聊
 *
 * 凭证通过环境变量设置：
 *   export FEISHU_APP_ID=cli_xxx
 *   export FEISHU_APP_SECRET=xxx
 *   export FEISHU_DEFAULT_CHAT_ID=oc_xxxx
 *
 * 或使用 .env 文件（需 dotenv 支持）
 *
 * 前置条件：
 *   1. 在飞书开放平台 (https://open.feishu.cn) 创建应用，获取 appId/appSecret
 *   2. 将应用添加到目标群聊
 *   3. 运行 npx lark-cli auth login 完成授权
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// ============================================================
//  凭证管理（优先环境变量，其次 .env 文件）
// ============================================================

/** 获取配置 */
function getConfig() {
  return {
    appId: process.env.FEISHU_APP_ID || '',
    appSecret: process.env.FEISHU_APP_SECRET || '',
    defaultChatId: process.env.FEISHU_DEFAULT_CHAT_ID || '',
    enabled: !!process.env.FEISHU_ENABLED || false,
  };
}

/**
 * 检查飞书集成是否就绪
 */
function isReady() {
  const cfg = getConfig();
  return !!(cfg.appId && cfg.appSecret);
}

// ============================================================
//  lark-cli 封装
// ============================================================

/**
 * 执行 lark-cli 命令
 * @param {string} cmd - 完整的 lark-cli 命令
 * @returns {{ ok: boolean, data: any, error?: string }}
 */
function larkCli(cmd) {
  try {
    const output = execSync(`npx lark-cli ${cmd}`, {
      cwd: path.join(__dirname, '..'),
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
    });
    return { ok: true, data: output.trim() };
  } catch (e) {
    const stderr = e.stderr ? e.stderr.toString() : '';
    const stdout = e.stdout ? e.stdout.toString() : '';
    return { ok: false, error: stderr || stdout || e.message, data: null };
  }
}

// ============================================================
//  消息发送
// ============================================================

/**
 * 发送文本消息到飞书群聊
 * @param {string} chatId - 群聊 ID
 * @param {string} text - 消息文本
 */
function sendMessage(chatId, text) {
  const data = JSON.stringify({
    receive_id: chatId,
    msg_type: 'text',
    content: JSON.stringify({ text }),
  });
  return larkCli(`api POST /open-apis/im/v1/messages?receive_id_type=chat_id --data '${data}' --as bot`);
}

/**
 * 发送富文本消息（支持标题、链接等）
 * @param {string} chatId - 群聊 ID
 * @param {object} postContent - 飞书 post 消息结构
 */
function sendPostMessage(chatId, postContent) {
  const data = JSON.stringify({
    receive_id: chatId,
    msg_type: 'post',
    content: JSON.stringify(postContent),
  });
  return larkCli(`api POST /open-apis/im/v1/messages?receive_id_type=chat_id --data '${data}' --as bot`);
}

// ============================================================
//  发布更新消息构建
// ============================================================

/**
 * 构建发布通知富文本消息
 * @param {object} release
 * @param {string} release.name - 版本号，如 "v1.2.0"
 * @param {string} release.app - 应用名称
 * @param {string} [release.platform] - 平台，如 Windows / macOS
 * @param {string} [release.channel] - 渠道，如 stable / beta / alpha
 * @param {string} release.notes - 更新说明
 * @param {string} [release.downloadUrl] - 下载链接
 * @param {string} [release.publisher] - 发布人
 */
function buildReleasePost(release) {
  const lines = [
    [{ tag: 'text', text: `🚀 ${release.app} ${release.name} 发布` }],
    [{ tag: 'text', text: '' }],
  ];

  const fields = [
    ['应用', release.app],
    ['版本', release.name],
  ];
  if (release.channel) fields.push(['渠道', release.channel]);
  if (release.platform) fields.push(['平台', release.platform]);
  if (release.publisher) fields.push(['发布人', release.publisher]);

  for (const [k, v] of fields) {
    lines.push([{ tag: 'text', text: `${k}：${v}` }]);
  }

  lines.push([{ tag: 'text', text: '' }]);
  lines.push([{ tag: 'text', text: '📋 更新说明' }]);
  lines.push([{ tag: 'text', text: release.notes }]);

  if (release.downloadUrl) {
    lines.push([{ tag: 'text', text: '' }]);
    lines.push([
      { tag: 'text', text: '📥 下载：' },
      { tag: 'a', text: release.downloadUrl, href: release.downloadUrl },
    ]);
  }

  return { zh_cn: { title: `${release.app} ${release.name} 发布`, content: lines } };
}

/**
 * 发送发布通知到飞书群
 * @param {object} release - 发布信息
 * @param {string} [chatId] - 群聊 ID，默认使用环境变量 FEISHU_DEFAULT_CHAT_ID
 * @returns {Promise<{ok: boolean, data?: any, error?: string}>}
 */
async function notifyRelease(release, chatId) {
  const cfg = getConfig();
  const targetChatId = chatId || cfg.defaultChatId;

  if (!cfg.enabled) {
    console.log('[feishu] 通知未启用（设置 FEISHU_ENABLED=true）');
    return { ok: false, error: 'not enabled' };
  }
  if (!targetChatId) {
    return { ok: false, error: '未指定群聊 ID（FEISHU_DEFAULT_CHAT_ID）' };
  }
  if (!cfg.appId || !cfg.appSecret) {
    return { ok: false, error: '飞书凭证未配置（FEISHU_APP_ID / FEISHU_APP_SECRET）' };
  }

  const post = buildReleasePost(release);
  const result = sendPostMessage(targetChatId, post);
  if (result.ok) {
    console.log(`[feishu] ✅ 发布通知已发送：${release.name}`);
  } else {
    console.error(`[feishu] ❌ 发送失败：`, result.error);
  }
  return result;
}

module.exports = {
  getConfig,
  isReady,
  larkCli,
  sendMessage,
  sendPostMessage,
  buildReleasePost,
  notifyRelease,
};
