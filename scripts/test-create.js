const http = require('http');
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJvcGVuSWQiOiJhZG1pbiIsIm5hbWUiOiLnrqHnkIblkZgiLCJyb2xlIjoiUk9MRV9BRE1JTiIsImlhdCI6MTc4MDA0MTI3NSwiZXhwIjoxNzgwNjQ2MDc1fQ.SPFui8DjsNebp-Yr0oAIk01uDruPQp2GqtRYgyOinwg';

function api(method, path, body) {
  return new Promise((resolve) => {
    const opts = { hostname: 'localhost', port: 3000, path: '/api' + path, method,
      headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' } };
    const r = http.request(opts, (res) => { let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(JSON.parse(d))); });
    r.on('error', e => resolve({ ok: false, error: e.message }));
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function main() {
  // 1. Test list
  console.log('=== 列表 ===');
  const list = await api('GET', '/releases');
  console.log('记录数:', list.data?.records?.length || 0);

  // 2. Test create
  console.log('\n=== 新建 ===');
  const body = { name: '测试', version: 'v1.0', scope: '全平台', changeOrder: 'CR-001',
    notes: '新建测试', svnLink: 'https://svn.example.com', testItems: '功能测试',
    developers: 'dev1', testers: 'tester1' };
  const created = await api('POST', '/releases', body);
  console.log('结果:', JSON.stringify(created));

  if (created.ok) {
    // 3. Verify it shows up
    console.log('\n=== 验证列表 ===');
    const list2 = await api('GET', '/releases');
    console.log('记录数:', list2.data?.records?.length || 0);
    if (list2.data?.records?.length > 0) {
      console.log('第一条:', list2.data.records[0].name, list2.data.records[0].version);
    }
  }
}
main();
