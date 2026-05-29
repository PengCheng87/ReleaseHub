/**
 * Bitable SDK 封装服务
 *
 * 基于 lark-cli base +record-* 命令。
 * 使用 --format json 获取结构化数据（含 record_id_list 和 fields 字段名）。
 */

const { lark } = require('../utils/lark-cli');
const fs = require('fs');
const path = require('path');

// 绝对路径用于写入，相对路径用于 @ 引用（避免空格问题）
const ABS_DATA = path.join(__dirname, '..', '..', 'data');
const REL_DATA = 'data';
if (!fs.existsSync(ABS_DATA)) fs.mkdirSync(ABS_DATA, { recursive: true });
function tmpPath(prefix) { return { abs: path.join(ABS_DATA, prefix + '_' + Date.now() + '.json'), rel: REL_DATA + '/' + prefix + '_' + Date.now() + '.json' }; }

class BitableRepository {
  constructor(baseId, tableId) {
    if (!baseId || !tableId) throw new Error('baseId 和 tableId 为必填参数');
    this.baseToken = baseId;
    this.tableId = tableId;
  }

  _baseArgs() { return ['--base-token', this.baseToken, '--table-id', this.tableId]; }

  /**
   * 将 lark-cli 返回的数组格式转为 key-value 对象
   * 响应格式: { record_id_list: [ids], fields: [names], data: [[vals]], total, has_more }
   */
  _toRecords(responseData) {
    if (!responseData) return { records: [], total: 0 };
    const { record_id_list = [], fields = [], data = [], total } = responseData;
    const records = data.map((row, idx) => {
      const obj = {};
      for (let i = 0; i < fields.length && i < row.length; i++) {
        obj[fields[i]] = row[i];
      }
      return {
        recordId: record_id_list[idx] || '',
        fields: obj,
      };
    });
    return { records, total: total ?? records.length };
  }

  _toRecord(responseData) {
    if (!responseData) return null;
    const { record_id_list = [], fields = [], data = [] } = responseData;
    if (!data.length) return null;
    const obj = {};
    for (let i = 0; i < fields.length && i < data[0].length; i++) {
      obj[fields[i]] = data[0][i];
    }
    return { recordId: record_id_list[0] || '', fields: obj };
  }

  async list(params = {}) {
    const { pageSize = 20, pageToken } = params;
    const args = ['base', '+record-list', ...this._baseArgs(),
      '--limit', String(pageSize), '--format', 'json'];
    if (pageToken) args.push('--offset', String(pageToken));

    const result = lark(args);
    if (!result.ok || !result.data) {
      console.error('[bitable] list error:', result.error);
      return { ok: false, error: result.error || '查询失败' };
    }

    const { records, total } = this._toRecords(result.data.data);
    return {
      ok: true,
      data: {
        records,
        pageToken: result.data.data?.has_more ? String((parseInt(pageToken) || 0) + pageSize) : null,
        total,
      },
    };
  }

  async get(recordId) {
    if (!recordId) return { ok: false, error: 'recordId 为必填参数' };
    const args = ['base', '+record-get', ...this._baseArgs(),
      '--record-id', recordId, '--format', 'json'];
    const result = lark(args);
    if (!result.ok) return { ok: false, error: result.error };

    const record = this._toRecord(result.data.data);
    if (!record) return { ok: false, error: '记录不存在' };
    return { ok: true, data: record };
  }

  async create(fields) {
    if (!fields || typeof fields !== 'object') return { ok: false, error: 'fields 必须是对象' };
    const t = tmpPath('create');
    fs.writeFileSync(t.abs, JSON.stringify(fields), 'utf-8');
    const args = ['base', '+record-upsert', ...this._baseArgs(),
      '--json', '@' + t.rel];
    const result = lark(args);
    try { fs.unlinkSync(t.abs); } catch (_) {}
    if (!result.ok) return { ok: false, error: result.error };
    const recordId = result.data?.data?.record?.record_id_list?.[0];
    return { ok: true, data: { recordId: recordId || '' } };
  }

  async update(recordId, fields) {
    if (!recordId) return { ok: false, error: 'recordId 为必填参数' };
    if (!fields || typeof fields !== 'object') return { ok: false, error: 'fields 必须是对象' };
    const t = tmpPath('update');
    fs.writeFileSync(t.abs, JSON.stringify(fields), 'utf-8');
    const args = ['base', '+record-upsert', ...this._baseArgs(),
      '--record-id', recordId, '--json', '@' + t.rel];
    const result = lark(args);
    try { fs.unlinkSync(t.abs); } catch (_) {}
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, data: { recordId } };
  }

  async batchCreate(records) {
    if (!Array.isArray(records)) return { ok: false, error: 'records 必须是数组' };
    const t = tmpPath('batch');
    fs.writeFileSync(t.abs, JSON.stringify({ records }), 'utf-8');
    const args = ['base', '+record-batch-create', ...this._baseArgs(),
      '--json', '@' + t.rel];
    const result = lark(args);
    try { fs.unlinkSync(t.abs); } catch (_) {}
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, data: { recordIds: result.data?.data?.record_ids || [] } };
  }

  async delete(recordId) {
    if (!recordId) return { ok: false, error: 'recordId 为必填参数' };
    const t = tmpPath('del');
    fs.writeFileSync(t.abs, JSON.stringify({ record_id_list: [recordId] }), 'utf-8');
    const args = ['base', '+record-delete', ...this._baseArgs(),
      '--json', '@' + t.rel, '--yes'];
    const result = lark(args);
    try { fs.unlinkSync(t.abs); } catch (_) {}
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, data: null };
  }

  async search(keyword, fields = [], pageSize = 20) {
    if (!keyword) return { ok: false, error: 'keyword 为必填参数' };
    const searchJson = { keyword, search_fields: fields, limit: pageSize };
    const t = tmpPath('search');
    fs.writeFileSync(t.abs, JSON.stringify(searchJson), 'utf-8');
    const args = ['base', '+record-search', ...this._baseArgs(),
      '--json', '@' + t.rel, '--format', 'json'];
    const result = lark(args);
    try { fs.unlinkSync(t.abs); } catch (_) {}
    if (!result.ok) return { ok: false, error: result.error };

    const { records, total } = this._toRecords(result.data.data);
    return { ok: true, data: { records, total } };
  }
}

module.exports = { BitableRepository };
