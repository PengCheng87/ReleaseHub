/**
 * 发布模板渲染引擎
 *
 * 支持将发布模板与变量数据结合，渲染出最终的通知内容。
 * 模板语法: {{变量名}}
 */

/**
 * 使用变量数据渲染模板字符串
 *
 * @param {string} template - 模板内容，如 "🚀 {{app}} {{version}} 发布"
 * @param {object} vars - 变量键值对
 * @returns {string} 渲染后的文本
 */
function render(template, vars = {}) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (vars[key] === undefined || vars[key] === null) {
      return `{{${key}}}`; // 保留未提供的变量占位符
    }
    return String(vars[key]);
  });
}

/**
 * 渲染发布通知内容
 *
 * @param {object} template - 模板对象 { name, content, variables }
 * @param {object} release - 发布数据
 * @returns {string} 渲染后的通知文本
 */
function renderRelease(template, release) {
  const vars = {
    app: release.name || '',
    version: release.version || '',
    channel: release.channel || '',
    platform: release.platform || '',
    notes: release.notes || '',
    downloadUrl: release.downloadUrl || '',
    publisher: release.publisher || '',
    changeOrder: release.changeOrder || '',
    scope: release.scope || '',
    svnLink: release.svnLink || '',
  };
  return render(template.content || '', vars);
}

/**
 * 将飞书 post 消息内容中的模板变量替换为实际值
 *
 * @param {object} postContent - 飞书 post 消息结构
 * @param {object} vars - 变量键值对
 * @returns {object} 替换后的 post 消息结构
 */
function renderPost(postContent, vars) {
  const result = JSON.parse(JSON.stringify(postContent));
  function walk(node) {
    if (typeof node === 'string') return render(node, vars);
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      for (const key of Object.keys(node)) {
        node[key] = walk(node[key]);
      }
    }
    return node;
  }
  return walk(result);
}

module.exports = { render, renderRelease, renderPost };
