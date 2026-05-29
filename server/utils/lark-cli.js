/**
 * lark-cli 工具函数
 *
 * 通过 spawnSync 安全地调用 lark-cli，避免 shell 注入风险。
 */

const { spawnSync } = require('child_process');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..', '..');

/**
 * 为 cmd.exe 转义参数（双引号包围，内部双引号加倍）
 */
function cmdEscape(arg) {
  return '"' + String(arg).replace(/"/g, '""') + '"';
}

/**
 * 简单 shell 风格参数解析（仅处理双引号）
 */
function parseArgs(cmd) {
  const args = [];
  let current = '';
  let inQuote = false;
  for (const c of cmd) {
    if (c === '"') { inQuote = !inQuote; continue; }
    if (c === ' ' && !inQuote) {
      if (current) { args.push(current); current = ''; }
      continue;
    }
    current += c;
  }
  if (current) args.push(current);
  return args;
}

/**
 * 从文本中提取第一个完整的 JSON 对象/数组，支持多行格式化 JSON。
 * 使用栈匹配处理嵌套的 {} 和 []，正确处理转义字符串。
 */
function extractJson(text) {
  const start = text.search(/[{[]/);
  if (start === -1) return '';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (esc) { esc = false; continue; }
    if (c === '\\' && inStr) { esc = true; continue; }
    if (c === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      if (--depth === 0) return text.slice(start, i + 1);
    }
  }
  return '';
}

/**
 * 执行 lark-cli 命令
 *
 * @param {string | string[]} cmd - 命令字符串或参数数组
 *   字符串格式: 'base record-list --base-id "xxx" --table-id "yyy"'
 *   数组格式: ['base', 'record-list', '--base-id', 'xxx']
 * @returns {{ ok: boolean, data: any, error?: string }}
 */
function lark(cmd) {
  const args = ['lark-cli', ...(Array.isArray(cmd) ? cmd : parseArgs(cmd))];

  try {
    let result;

    if (process.platform === 'win32') {
      // Windows: npx.cmd 需要 shell，构造命令行字符串
      const cmdLine = 'npx ' + args.map(cmdEscape).join(' ');
      result = spawnSync(cmdLine, [], {
        cwd: PROJECT_ROOT,
        encoding: 'utf-8',
        maxBuffer: 10 * 1024 * 1024,
        timeout: 30000,
        shell: true,
        windowsHide: true,
      });
    } else {
      result = spawnSync('npx', args, {
        cwd: PROJECT_ROOT,
        encoding: 'utf-8',
        maxBuffer: 10 * 1024 * 1024,
        timeout: 30000,
        shell: false,
      });
    }

    const stdout = result.stdout?.trim() || '';
    const stderr = result.stderr?.trim() || '';

    // 成功时 stdout 为 JSON
    if (result.status === 0) {
      const jsonStr = extractJson(stdout) || extractJson(stderr);
      if (jsonStr) {
        try {
          const parsed = JSON.parse(jsonStr);
          // lark-cli 可能返回 { ok: false, error: {...} }
          if (parsed && parsed.ok === false) {
            return { ok: false, error: parsed.error?.message || parsed.error || '请求失败' };
          }
          return { ok: true, data: parsed };
        } catch (_) { /* fall through */ }
      }
      return { ok: true, data: stdout || stderr };
    }

    // 失败时 stderr 包含 JSON 错误信息
    const jsonStr = extractJson(stderr) || extractJson(stdout);
    if (jsonStr) {
      try {
        const parsed = JSON.parse(jsonStr);
        return { ok: false, error: parsed.error?.message || parsed.error?.type || JSON.stringify(parsed.error) };
      } catch (_) { /* fall through */ }
    }

    return { ok: false, error: stderr || stdout || `退出码 ${result.status}` };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

module.exports = { lark };
