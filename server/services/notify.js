/**
 * 飞书通知服务
 *
 * 封装发送发布通知到飞书群聊的功能。
 * 审批通过时自动触发通知。
 */

const config = require('../config');
const { lark } = require('../utils/lark-cli');
const { renderRelease } = require('./template');

/**
 * 构建飞书 post 消息（富文本）
 */
function buildReleasePost(release) {
  const lines = [
    [{ tag: 'text', text: `🚀 ${release.name} ${release.version} 发布` }],
    [{ tag: 'text', text: '' }],
  ];

  const fields = [
    ['应用', release.name],
    ['版本', release.version],
  ];
  if (release.channel) fields.push(['渠道', release.channel]);
  if (release.platform) fields.push(['平台', release.platform]);
  if (release.publisher) fields.push(['发布人', release.publisher]);
  if (release.changeOrder) fields.push(['变更单号', release.changeOrder]);
  if (release.scope) fields.push(['适用范围', release.scope]);

  for (const [k, v] of fields) {
    lines.push([{ tag: 'text', text: `${k}：${v}` }]);
  }

  lines.push([{ tag: 'text', text: '' }]);
  lines.push([{ tag: 'text', text: '📋 更新说明' }]);
  lines.push([{ tag: 'text', text: release.notes || '无' }]);

  if (release.notesAttention) {
    lines.push([{ tag: 'text', text: '' }]);
    lines.push([{ tag: 'text', text: `⚠️ 注意：${release.notesAttention}` }]);
  }

  if (release.downloadUrl) {
    lines.push([{ tag: 'text', text: '' }]);
    lines.push([
      { tag: 'text', text: '📥 下载：' },
      { tag: 'a', text: release.downloadUrl, href: release.downloadUrl },
    ]);
  }

  return { zh_cn: { title: `${release.name} ${release.version} 发布`, content: lines } };
}

/**
 * 发送发布通知到飞书群
 *
 * @param {object} release - 发布数据
 * @param {string} [chatId] - 群聊 ID，默认 .env 配置
 * @returns {Promise<{ok: boolean, data?: any, error?: string}>}
 */
async function notifyRelease(release, chatId) {
  const targetChatId = chatId || config.feishu.defaultChatId;

  if (!config.feishu.appId || !config.feishu.appSecret) {
    console.log('[notify] 飞书凭证未配置，跳过通知');
    return { ok: false, error: 'FEISHU_APP_ID / FEISHU_APP_SECRET 未配置' };
  }

  if (!targetChatId) {
    console.log('[notify] 未指定群聊 ID，跳过通知');
    return { ok: false, error: '未配置 FEISHU_DEFAULT_CHAT_ID' };
  }

  const post = buildReleasePost(release);
  const body = {
    receive_id: targetChatId,
    msg_type: 'post',
    content: JSON.stringify(post),
  };

  const result = lark([
    'api', 'POST',
    '/open-apis/im/v1/messages?receive_id_type=chat_id',
    '--data', JSON.stringify(body),
    '--as', 'bot',
  ]);

  if (result.ok) {
    console.log(`[notify] ✅ 发布通知已发送至 ${targetChatId}`);
  } else {
    console.error(`[notify] ❌ 发送失败:`, result.error);
  }
  return result;
}

module.exports = { notifyRelease, buildReleasePost };
