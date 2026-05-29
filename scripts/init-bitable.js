#!/usr/bin/env node

/**
 * 初始化飞书多维表格（Bitable）结构
 * 为 ReleaseHub 创建所有数据表及字段
 *
 * 用法: node scripts/init-bitable.js
 *
 * 前置条件:
 *   - lark-cli auth login 已完成
 *   - 飞书应用有 bitable:app 相关权限
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// ============================================================
//  飞书 CLI 封装
// ============================================================

const PROJECT_ROOT = path.join(__dirname, '..');
const CONFIG_PATH = path.join(PROJECT_ROOT, '.bitable.json');

function lark(cmd) {
  const fullCmd = `npx lark-cli ${cmd}`;
  try {
    const out = execSync(fullCmd, { cwd: PROJECT_ROOT, encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
    return JSON.parse(out.trim());
  } catch (e) {
    // Try to parse partial JSON output
    const stderr = e.stderr?.toString() || '';
    const stdout = e.stdout?.toString() || '';
    try { return JSON.parse(stdout.trim()); } catch (_) {}
    console.error(`[init] 命令失败: ${fullCmd}`);
    console.error(stderr || stdout || e.message);
    return { ok: false, error: stderr || stdout || e.message };
  }
}

// ============================================================
//  表结构定义
// ============================================================

const SCHEMA = {
  name: 'ReleaseHub 产品软件全生命周期管理平台',
  tables: [
    // ---- 产品表 ----
    {
      name: '产品表',
      fields: [
        { name: '产品名称', type: 'text', desc: '必填' },
        { name: '产品编码', type: 'text', desc: '唯一标识' },
        { name: '产品负责人', type: 'user', desc: '飞书人员，单选' },
        { name: '产品线分类', type: 'select', desc: '枚举：控制软件/交互软件/驱动器软件/三维图像处理板软件', options: ['控制软件', '交互软件', '驱动器软件', '三维图像处理板软件'] },
        { name: '状态', type: 'select', desc: '启用/停用', options: ['启用', '停用'] },
        { name: '创建时间', type: 'created_at', desc: '系统自动' },
        { name: '描述', type: 'text', desc: '产品说明' },
      ],
    },
    // ---- 软件版本发布表 ----
    {
      name: '软件版本发布表',
      fields: [
        { name: '软件型号及名称', type: 'text', desc: '必填' },
        { name: '适用范围', type: 'text', desc: '必填，适用产品和场景说明' },
        { name: '发布版本', type: 'text', desc: '必填，语义化版本号' },
        { name: '发布时间', type: 'created_at', desc: '系统自动记录' },
        { name: '变更单号', type: 'text', desc: '必填，关联CR单号' },
        { name: '变更内容', type: 'text', desc: '富文本Markdown' },
        { name: '是否为最新版本', type: 'checkbox', desc: '系统自动标记' },
        { name: '注意点', type: 'text', desc: '配套升级要求、兼容性说明' },
        { name: '该版本测试项', type: 'text', desc: '已测和未测项清单' },
        { name: '开发人员', type: 'user', desc: '飞书人员，多选' },
        { name: '测试人员', type: 'user', desc: '飞书人员，多选' },
        { name: 'SVN链接', type: 'url', desc: '必填，版本代码库地址' },
        { name: '审批状态', type: 'select', desc: '审批流程驱动', options: ['审批中', '已发布', '已撤销'] },
        { name: '所属产品', type: 'lookup', desc: '单向关联→产品表' },
        { name: '适用硬件版本', type: 'lookup', desc: '可选，关联硬件版本表' },
        { name: '已解决缺陷', type: 'lookup', desc: '关联缺陷关联表' },
        { name: '遗留缺陷', type: 'lookup', desc: '关联缺陷关联表' },
        { name: '附件', type: 'attachment', desc: '多文件上传' },
        { name: '使用模板', type: 'lookup', desc: '关联发布模板表' },
      ],
    },
    // ---- 发布模板表 ----
    {
      name: '发布模板表',
      fields: [
        { name: '模板名称', type: 'text', desc: '必填' },
        { name: 'Schema定义', type: 'text', desc: 'JSON Schema定义字段结构' },
        { name: '是否为默认模板', type: 'checkbox', desc: '系统默认模板' },
        { name: '版本号', type: 'number', desc: '模板版本' },
        { name: '创建人', type: 'user', desc: '系统自动' },
        { name: '创建时间', type: 'created_at', desc: '系统自动' },
        { name: '适用产品线', type: 'lookup', desc: '多选，关联产品表' },
      ],
    },
    // ---- 硬件版本表 ----
    {
      name: '硬件版本表',
      fields: [
        { name: '硬件版本号', type: 'text', desc: '必填，唯一' },
        { name: '硬件名称', type: 'text', desc: '必填' },
        { name: '主要特征', type: 'text', desc: '硬件规格、接口定义' },
        { name: '发布状态', type: 'select', desc: '已发布/开发中/已停产', options: ['开发中', '已发布', '已停产'] },
        { name: '创建人', type: 'user' },
        { name: '创建时间', type: 'created_at' },
      ],
    },
    // ---- 设备配置表 ----
    {
      name: '设备配置表',
      fields: [
        { name: '设备编号', type: 'text', desc: '唯一' },
        { name: '设备类型', type: 'text' },
        { name: '所属产品', type: 'lookup', desc: '关联产品表' },
        { name: '部署位置', type: 'select', desc: '内部/外部', options: ['内部', '外部'] },
        { name: '硬件版本', type: 'lookup', desc: '关联硬件版本表' },
        { name: '软件版本', type: 'lookup', desc: '关联软件发布表' },
        { name: '维护人', type: 'user', desc: '飞书人员' },
        { name: '客户信息', type: 'text' },
        { name: '省份', type: 'text' },
        { name: '城市', type: 'text' },
        { name: '详细地址', type: 'text' },
        { name: '创建时间', type: 'created_at' },
      ],
    },
    // ---- 缺陷关联表 ----
    {
      name: '缺陷关联表',
      fields: [
        { name: '外部缺陷ID', type: 'text', desc: '缺陷管理平台ID' },
        { name: '缺陷标题', type: 'text' },
        { name: '缺陷状态', type: 'select', desc: '已修复/待修复/关闭', options: ['待修复', '已修复', '关闭'] },
        { name: '严重等级', type: 'select', desc: '严重/一般/轻微', options: ['严重', '一般', '轻微'] },
        { name: '关联版本', type: 'lookup', desc: '关联软件发布表' },
        { name: '同步时间', type: 'updated_at', desc: '最后同步时间戳' },
      ],
    },
    // ---- 角色权限表 ----
    {
      name: '角色权限表',
      fields: [
        { name: '角色名称', type: 'text', desc: '如：系统管理员、软件测试工程师' },
        { name: '角色编码', type: 'text', desc: '如 ROLE_ADMIN' },
        { name: '权限点集合', type: 'text', desc: 'JSON格式的功能权限点编码' },
        { name: '数据范围', type: 'select', desc: '全部数据/部门数据/个人数据', options: ['全部数据', '部门数据', '个人数据', '自定义范围'] },
        { name: '描述', type: 'text', desc: '角色职责说明' },
      ],
    },
  ],
};

// ============================================================
//  字段类型映射
// ============================================================

function mapFieldType(type) {
  const map = {
    text: 'text',
    number: 'number',
    checkbox: 'checkbox',
    select: 'select',
    user: 'user',
    url: 'url',
    attachment: 'file',
    created_at: 'created_time',
    updated_at: 'updated_time',
    lookup: 'lookup',
  };
  return map[type] || 'text';
}

// ============================================================
//  主流程
// ============================================================

async function main() {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║   ReleaseHub Bitable 初始化                   ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');

  // Step 1: 创建 Base
  console.log('[1/3] 创建多维表格...');
  const baseResult = lark(`base +base-create --name "${SCHEMA.name}"`);
  if (!baseResult.ok) {
    console.error('创建失败:', baseResult.error);
    process.exit(1);
  }
  const baseId = baseResult.data?.base?.id || baseResult.data?.base?.token || baseResult.data?.base?.guid;
  console.log(`  ✅ Base 创建成功: ${baseId}`);
  console.log(`  📋 ${SCHEMA.name}`);

  // Step 2: 逐个创建表
  console.log(`\n[2/3] 创建 ${SCHEMA.tables.length} 个数据表...`);
  const tableIds = {};

  for (const table of SCHEMA.tables) {
    console.log(`  → 创建表: ${table.name}`);

    const createResult = lark(`base +table-create --base-id "${baseId}" --name "${table.name}"`);
    if (!createResult.ok) {
      console.error(`  ❌ 创建表失败: ${table.name}`, createResult.error);
      continue;
    }

    const tableId = createResult.data?.table?.id || createResult.data?.table?.table_id;
    tableIds[table.name] = tableId;
    console.log(`    ✅ 表已创建: ${tableId}`);

    // Step 3: 创建字段
    for (const field of table.fields) {
      const fieldType = mapFieldType(field.type);
      let fieldCmd = `base +field-create --base-id "${baseId}" --table-id "${tableId}" --name "${field.name}" --type "${fieldType}"`;

      // Handle select options
      if (field.type === 'select' && field.options) {
        const optionsJson = JSON.stringify(field.options);
        fieldCmd += ` --options '${optionsJson}'`;
      }

      const fieldResult = lark(fieldCmd);
      if (fieldResult.ok) {
        console.log(`    ✅ 字段: ${field.name} (${fieldType})`);
      } else {
        console.warn(`    ⚠️  字段 ${field.name}: ${fieldResult.error?.message || '跳过'}`);
      }
    }
  }

  // Step 4: 保存配置
  console.log(`\n[3/3] 保存配置...`);
  const config = { baseId, tableIds, createdAt: new Date().toISOString() };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  console.log(`  ✅ 配置已保存: ${CONFIG_PATH}`);

  console.log(`\n${'='.repeat(50)}`);
  console.log('  Bitable 初始化完成!');
  console.log(`  Base ID: ${baseId}`);
  console.log(`  ${'='.repeat(50)}`);
  console.log('');
  console.log('  请将以下内容添加到 .env 文件:');
  console.log(`  FEISHU_BITABLE_ID=${baseId}`);
  console.log('');
}

main().catch(console.error);
