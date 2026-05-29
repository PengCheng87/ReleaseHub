/**
 * 软件版本发布 API 路由
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const { notifyRelease } = require('../services/notify');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '软件版本发布表');

// 字段映射（飞书表格字段）
const RELEASE_FIELDS = {
  name: '软件型号及名称',
  version: '发布版本',
  channel: '发布渠道',
  platform: '平台',
  notes: '变更内容',
  downloadUrl: '下载链接',
  publisher: '发布人',
  status: '发布状态',
  defectIds: '关联缺陷',
  approvalStatus: '审批状态',
  changeOrder: '变更单号',
  scope: '适用范围',
  svnLink: 'SVN链接',
  developers: '开发人员',
  testers: '测试人员',
  notesAttention: '注意点',
  testItems: '该版本测试项',
};

/**
 * GET /api/releases - 发布列表（分页+筛选+搜索）
 */
router.get('/', async (req, res, next) => {
  try {
    const { pageSize = 20, pageToken, filter, sort, keyword } = req.query;
    if (keyword) {
      const result = await repo.search(keyword, [RELEASE_FIELDS.name, RELEASE_FIELDS.version, RELEASE_FIELDS.notes], pageSize);
      return res.json({
        ok: result.ok,
        data: result.ok ? transformRecords(result.data.records) : undefined,
        error: result.error,
      });
    }
    const result = await repo.list({ pageSize, pageToken, filter, sort });
    res.json({
      ok: result.ok,
      data: result.ok ? {
        records: transformRecords(result.data.records),
        pageToken: result.data.pageToken,
      } : undefined,
      error: result.error,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/releases/compare - 版本对比（必须在 /:id 之前注册）
 */
router.get('/compare', async (req, res, next) => {
  try {
    const { ids } = req.query;
    if (!ids) throw new AppError('请提供两个版本的 id，用逗号分隔', 400, 'VALIDATION_ERROR');

    const idList = ids.split(',').map(s => s.trim()).filter(Boolean);
    if (idList.length < 2) throw new AppError('请提供至少两个版本 id', 400, 'VALIDATION_ERROR');
    if (idList.length > 5) throw new AppError('一次最多对比 5 个版本', 400, 'VALIDATION_ERROR');

    const records = await Promise.all(idList.map(id => repo.get(id)));
    const validRecords = records.filter(r => r.ok).map(r => transformRecord(r.data));

    if (validRecords.length < 2) throw new AppError('对比的版本记录不存在', 404, 'NOT_FOUND');

    const diffFields = ['version', 'channel', 'platform', 'notes', 'status', 'approvalStatus',
                        'publisher', 'changeOrder', 'scope', 'svnLink', 'developers', 'testers',
                        'notesAttention', 'testItems', 'downloadUrl'];

    const comparison = diffFields.map(field => ({
      field,
      values: validRecords.map(r => ({ id: r.id, value: r[field] || null })),
      changed: new Set(validRecords.map(r => JSON.stringify(r[field]))).size > 1,
    }));

    res.json({
      ok: true,
      data: {
        versions: validRecords.map(r => ({ id: r.id, name: r.name, version: r.version })),
        comparison,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/releases/:id - 发布详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('发布记录不存在', 404, 'NOT_FOUND');
    res.json({
      ok: true,
      data: transformRecord(result.data),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/releases - 创建发布
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN, ROLES.TEST_ENGINEER, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { name, version, channel, platform, notes, downloadUrl, publisher,
            changeOrder, scope, svnLink, developers, testers, notesAttention, testItems } = req.body;

    // 验证必填字段
    if (!name || !version) {
      throw new AppError('应用名称(name)和版本号(version)为必填项', 400, 'VALIDATION_ERROR');
    }

    const fields = {
      [RELEASE_FIELDS.name]: name,
      [RELEASE_FIELDS.version]: version,
      [RELEASE_FIELDS.channel]: channel || 'stable',
      [RELEASE_FIELDS.platform]: platform || '',
      [RELEASE_FIELDS.notes]: notes || '',
      [RELEASE_FIELDS.downloadUrl]: downloadUrl || '',
      [RELEASE_FIELDS.publisher]: publisher || req.user.name,
      [RELEASE_FIELDS.status]: 'published',
      [RELEASE_FIELDS.changeOrder]: changeOrder || '',
      [RELEASE_FIELDS.scope]: scope || '',
      [RELEASE_FIELDS.svnLink]: svnLink || '',
      [RELEASE_FIELDS.notesAttention]: notesAttention || '',
      [RELEASE_FIELDS.testItems]: testItems || '',
    };
    if (developers) fields[RELEASE_FIELDS.developers] = developers;
    if (testers) fields[RELEASE_FIELDS.testers] = testers;

    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建发布失败', 500, 'CREATE_ERROR');

    res.status(201).json({
      ok: true,
      data: {
        recordId: result.data.recordId,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/releases/:id - 更新发布
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.TEST_ENGINEER, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { name, version, channel, platform, notes, downloadUrl, publisher, status,
            changeOrder, scope, svnLink, developers, testers, notesAttention, testItems } = req.body;

    const fields = {};
    if (name) fields[RELEASE_FIELDS.name] = name;
    if (version) fields[RELEASE_FIELDS.version] = version;
    if (channel) fields[RELEASE_FIELDS.channel] = channel;
    if (platform) fields[RELEASE_FIELDS.platform] = platform;
    if (notes) fields[RELEASE_FIELDS.notes] = notes;
    if (downloadUrl) fields[RELEASE_FIELDS.downloadUrl] = downloadUrl;
    if (publisher) fields[RELEASE_FIELDS.publisher] = publisher;
    if (status) fields[RELEASE_FIELDS.status] = status;
    if (changeOrder) fields[RELEASE_FIELDS.changeOrder] = changeOrder;
    if (scope) fields[RELEASE_FIELDS.scope] = scope;
    if (svnLink) fields[RELEASE_FIELDS.svnLink] = svnLink;
    if (developers) fields[RELEASE_FIELDS.developers] = developers;
    if (testers) fields[RELEASE_FIELDS.testers] = testers;
    if (notesAttention) fields[RELEASE_FIELDS.notesAttention] = notesAttention;
    if (testItems) fields[RELEASE_FIELDS.testItems] = testItems;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新发布失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/releases/:id - 删除发布
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除发布失败', 500, 'DELETE_ERROR');
    res.json({ ok: true, message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

// ============================================================
//  审批工作流
// ============================================================

/** 可流转的下一状态映射 */
const APPROVAL_TRANSITIONS = {
  'draft':     ['审批中'],
  '审批中':      ['已发布', '已撤销'],
  '已发布':      [],
  '已撤销':      ['审批中'],   // 重新提交
};

/**
 * PUT /api/releases/:id/submit - 提交审批
 */
router.put('/:id/submit', authMiddleware, requireRole(ROLES.ADMIN, ROLES.TEST_ENGINEER), async (req, res, next) => {
  try {
    const record = await repo.get(req.params.id);
    if (!record.ok) throw new AppError('发布记录不存在', 404, 'NOT_FOUND');

    const current = record.data.fields?.[RELEASE_FIELDS.approvalStatus] || 'draft';
    if (!['draft', '已撤销'].includes(current)) {
      throw new AppError(`当前状态为"${current}"，不能提交审批`, 400, 'INVALID_TRANSITION');
    }

    const result = await repo.update(req.params.id, {
      [RELEASE_FIELDS.approvalStatus]: '审批中',
    });
    if (!result.ok) throw new AppError('提交审批失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '已提交审批' });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/releases/:id/approve - 审批通过
 */
router.put('/:id/approve', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const record = await repo.get(req.params.id);
    if (!record.ok) throw new AppError('发布记录不存在', 404, 'NOT_FOUND');

    const current = record.data.fields?.[RELEASE_FIELDS.approvalStatus];
    if (current !== '审批中') {
      throw new AppError(`当前状态为"${current}"，不能审批通过`, 400, 'INVALID_TRANSITION');
    }

    const result = await repo.update(req.params.id, {
      [RELEASE_FIELDS.approvalStatus]: '已发布',
      [RELEASE_FIELDS.status]: 'published',
    });
    if (!result.ok) throw new AppError('审批操作失败', 500, 'UPDATE_ERROR');

    // 审批通过后自动发送飞书通知（异步，不阻塞响应）
    const release = transformRecord(record.data);
    notifyRelease(release).catch(err => {
      console.error('[notify] 异步通知失败:', err.message);
    });

    res.json({ ok: true, message: '审批通过，已发布' });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/releases/:id/reject - 审批驳回
 */
router.put('/:id/reject', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const record = await repo.get(req.params.id);
    if (!record.ok) throw new AppError('发布记录不存在', 404, 'NOT_FOUND');

    const current = record.data.fields?.[RELEASE_FIELDS.approvalStatus];
    if (current !== '审批中') {
      throw new AppError(`当前状态为"${current}"，不能驳回`, 400, 'INVALID_TRANSITION');
    }

    const result = await repo.update(req.params.id, {
      [RELEASE_FIELDS.approvalStatus]: '已撤销',
      [RELEASE_FIELDS.status]: 'rejected',
    });
    if (!result.ok) throw new AppError('驳回操作失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '已驳回' });
  } catch (err) {
    next(err);
  }
});

// ============================================================
//  工具函数
// ============================================================

/**
 * 将飞书记录映射到 API 响应格式
 */
function transformRecord(record) {
  if (!record || !record.fields) return null;
  const f = record.fields;
  return {
    id: record.recordId,
    name: f[RELEASE_FIELDS.name],
    version: f[RELEASE_FIELDS.version],
    channel: f[RELEASE_FIELDS.channel],
    platform: f[RELEASE_FIELDS.platform],
    notes: f[RELEASE_FIELDS.notes],
    downloadUrl: f[RELEASE_FIELDS.downloadUrl],
    publisher: f[RELEASE_FIELDS.publisher],
    status: f[RELEASE_FIELDS.status],
    defectIds: f[RELEASE_FIELDS.defectIds],
    approvalStatus: f[RELEASE_FIELDS.approvalStatus] || 'draft',
    changeOrder: f[RELEASE_FIELDS.changeOrder],
    scope: f[RELEASE_FIELDS.scope],
    svnLink: f[RELEASE_FIELDS.svnLink],
    developers: f[RELEASE_FIELDS.developers],
    testers: f[RELEASE_FIELDS.testers],
    notesAttention: f[RELEASE_FIELDS.notesAttention],
    testItems: f[RELEASE_FIELDS.testItems],
  };
}

/**
 * 将多条记录映射到 API 响应格式
 */
function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;