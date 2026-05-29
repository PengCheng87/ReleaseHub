#!/usr/bin/env node

/**
 * ReleaseHub API 测试脚本
 * 用于验证 API 端点功能
 * 
 * 使用方法：
 *   node scripts/test-api.js [token]
 */

const http = require('http');
const BASE_URL = 'http://localhost:3000/api';

const token = process.argv[2] || '';

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function makeRequest(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (token) {
      options.headers.Authorization = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          resolve({ status: res.statusCode, data: result });
        } catch (_) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function test() {
  log('\n╔══════════════════════════════════════╗', 'blue');
  log('║  ReleaseHub API 测试脚本            ║', 'blue');
  log('╚══════════════════════════════════════╝\n', 'blue');

  try {
    // 测试健康检查
    log('📋 测试 1: 健康检查', 'yellow');
    const healthRes = await makeRequest('/health');
    if (healthRes.status === 200 && healthRes.data.ok) {
      log('✅ 通过\n', 'green');
    } else {
      log('❌ 失败\n', 'red');
    }

    // 测试获取登录 URL
    log('📋 测试 2: 获取飞书登录 URL', 'yellow');
    const loginRes = await makeRequest('/auth/login');
    if (loginRes.status === 200 && loginRes.data.data.url) {
      log(`✅ 登录 URL: ${loginRes.data.data.url.substring(0, 80)}...\n`, 'green');
    } else {
      log('❌ 失败\n', 'red');
    }

    if (!token) {
      log('⚠️  未提供 token，跳过需要认证的测试', 'yellow');
      log('\n使用方法:\n  1. 访问 http://localhost:3000/api/auth/login\n  2. 完成飞书登录后获取 token\n  3. 运行: node scripts/test-api.js <token>\n', 'blue');
      return;
    }

    log('🔐 已提供 token，继续测试认证端点...\n', 'green');

    // 测试获取当前用户
    log('📋 测试 3: 获取当前用户信息', 'yellow');
    const meRes = await makeRequest('/auth/me');
    if (meRes.status === 200 && meRes.data.ok) {
      const user = meRes.data.data.user;
      log(`✅ 用户: ${user.name} (${user.openId})\n`, 'green');
    } else {
      log(`❌ 失败 (${meRes.status})\n`, 'red');
    }

    // 测试刷新 token
    log('📋 测试 4: 刷新 Token', 'yellow');
    const refreshRes = await makeRequest('/auth/refresh', 'POST', { token });
    if (refreshRes.status === 200 && refreshRes.data.ok) {
      log('✅ Token 已刷新\n', 'green');
    } else {
      log(`❌ 失败 (${refreshRes.status})\n`, 'red');
    }

    // 测试获取发布列表
    log('📋 测试 5: 获取发布列表', 'yellow');
    const listRes = await makeRequest('/releases');
    if (listRes.status === 200 && listRes.data.ok) {
      const count = listRes.data.data?.records?.length || 0;
      log(`✅ 获取 ${count} 条发布记录\n`, 'green');
    } else if (listRes.status === 200 && !listRes.data.ok) {
      log(`⚠️  ${listRes.data.error || '多维表格未初始化'}\n`, 'yellow');
    } else {
      log(`❌ 失败 (${listRes.status})\n`, 'red');
    }

    // 测试创建发布（需要权限）
    log('📋 测试 6: 创建发布记录', 'yellow');
    const createRes = await makeRequest('/releases', 'POST', {
      name: 'TestApp',
      version: 'v0.0.1-test',
      channel: 'alpha',
      platform: 'Windows',
      notes: '测试发布',
    });
    if (createRes.status === 201 && createRes.data.ok) {
      log(`✅ 创建成功 (${createRes.data.data.recordId})\n`, 'green');
    } else if (createRes.status === 403 || createRes.status === 401) {
      log(`⚠️  权限不足或未认证 (${createRes.status})\n`, 'yellow');
    } else {
      log(`❌ 失败 (${createRes.status}): ${createRes.data.error?.message}\n`, 'red');
    }

    // 测试获取模板列表
    log('📋 测试 7: 获取模板列表', 'yellow');
    const templateRes = await makeRequest('/templates');
    if (templateRes.status === 200 && templateRes.data.ok) {
      const count = templateRes.data.data?.length || 0;
      log(`✅ 获取 ${count} 个模板\n`, 'green');
    } else if (templateRes.status === 200 && !templateRes.data.ok) {
      log(`⚠️  ${templateRes.data.error || '多维表格未初始化'}\n`, 'yellow');
    } else {
      log(`❌ 失败 (${templateRes.status})\n`, 'red');
    }

    // 汇总
    log('╔══════════════════════════════════════╗', 'blue');
    log('║        测试完成！                    ║', 'blue');
    log('╚══════════════════════════════════════╝\n', 'blue');
    log('📚 API 文档: 查看 docs/API.md', 'blue');
    log('👨‍💻 开发指南: 查看 docs/DEVELOPER.md\n', 'blue');

  } catch (err) {
    log(`❌ 测试失败: ${err.message}\n`, 'red');
    log('检查事项:', 'yellow');
    log('  1. 确保 npm run start 已启动服务', 'yellow');
    log('  2. 确保服务运行在 http://localhost:3000', 'yellow');
    log('  3. 检查 .env 文件配置是否正确\n', 'yellow');
    process.exit(1);
  }
}

test();
