#!/usr/bin/env node
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const TMP_DIR = path.join(ROOT, 'data');
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

const BASE = 'TWj5bHHW8aE5BVsJaU3cqLvqnCY';
const T = {
  rel:'tblgwASfpb72zkN8',prod:'tblsdTOqb1LTp7lD',hw:'tbl8b53Cw0BTpUU9',
  def:'tbll1LobBmP0thnR',dev:'tbljpK58q7QoBgZ8',tpl:'tbl1puleWX4HPrzw',role:'tblhlrdxUfFAWbHh',
};
const NAMES = {rel:'软件版本发布表',prod:'产品表',hw:'硬件版本表',def:'缺陷关联表',dev:'设备配置表',tpl:'发布模板表',role:'角色权限表'};
const ALL = {
  rel:[['软件型号及名称','text'],['发布版本','text'],['发布渠道','text'],['平台','text'],['变更内容','text'],['下载链接','url'],['发布人','text'],['发布状态','text'],['审批状态','text'],['变更单号','text'],['适用范围','text'],['SVN链接','url'],['注意点','text'],['该版本测试项','text'],['开发人员','text'],['测试人员','text']],
  prod:[['产品名称','text'],['产品编码','text'],['产品负责人','text'],['产品线分类','text'],['状态','text'],['描述','text']],
  hw:[['硬件版本号','text'],['硬件名称','text'],['主要特征','text'],['发布状态','text']],
  def:[['外部缺陷ID','text'],['缺陷标题','text'],['缺陷状态','text'],['严重等级','text'],['关联版本','text']],
  dev:[['设备编号','text'],['设备类型','text'],['部署位置','text'],['客户信息','text'],['省份','text'],['城市','text'],['详细地址','text'],['维护人','text']],
  tpl:[['模板名称','text'],['模板说明','text'],['模板内容','text'],['模板变量','text'],['创建者','text']],
  role:[['角色名称','text'],['角色编码','text'],['权限点集合','text'],['数据范围','text'],['描述','text']],
};

function lark(args) {
  // Write --json to a temp file to avoid shell quoting issues
  const jsonIdx = args.indexOf('--json');
  if (jsonIdx !== -1 && jsonIdx + 1 < args.length) {
    const jsonContent = args[jsonIdx + 1];
    const tmpFile = path.join(TMP_DIR, 'field_' + Date.now() + '_' + Math.random().toString(36).slice(2,6) + '.json');
    fs.writeFileSync(tmpFile, jsonContent, 'utf-8');
    args[jsonIdx + 1] = '@' + tmpFile;
  }
  const fullCmd = 'npx lark-cli ' + args.map(a => /[ "]/.test(a) ? '"' + a.replace(/"/g,'""') + '"' : a).join(' ');
  const r = spawnSync(fullCmd, [], { cwd: ROOT, encoding: 'utf-8', timeout: 15000, shell: true, windowsHide: true });
  return { ok: r.status === 0, stdout: r.stdout || '', stderr: r.stderr || '' };
}

let ok = 0, fail = 0;
for (const [k, list] of Object.entries(ALL)) {
  console.log(`\n📋 ${NAMES[k]}:`);
  for (const [name, type] of list) {
    const json = JSON.stringify({ field_name: name, type });
    const r = lark(['base', '+field-create', '--base-token', BASE, '--table-id', T[k], '--json', json]);
    if (r.ok || r.stdout.includes('"ok": true') || r.stdout.includes('"created": true')) {
      ok++; process.stdout.write('✅');
    } else { fail++; process.stdout.write('❌'); }
    process.stdout.write(` ${name}\n`);
  }
}
console.log(`\n✅ ${ok} 成功, ❌ ${fail} 失败`);
