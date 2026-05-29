/**
 * 缺陷关联管理 API 路由
 *
 * 缺陷数据来源于外部缺陷管理平台（如 Jira、Tapd），
 * 通过 Open API 以只读方式同步核心信息。
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '缺陷关联表');

const DEFECT_FIELDS = {
  externalId: '外部缺陷ID',
  title: '缺陷标题',
  status: '缺陷状态',
  severity: '严重等级',
  relatedVersion: '关联版本',
};

/**
 * GET /api/defects - 缺陷列表（分页+搜索）
 */
router.get('/', async (req, res, next) => {
  try {
    const { pageSize = 20, pageToken, keyword } = req.query;
    if (keyword) {
      const result = await repo.search(keyword, [DEFECT_FIELDS.externalId, DEFECT_FIELDS.title], pageSize);
      return res.json({
        ok: result.ok,
        data: result.ok ? transformRecords(result.data.records) : undefined,
        error: result.error,
      });
    }
    const result = await repo.list({ pageSize, pageToken });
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
 * GET /api/defects/:id - 缺陷详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('缺陷记录不存在', 404, 'NOT_FOUND');
    res.json({ ok: true, data: transformRecord(result.data) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/defects - 创建缺陷记录
 *
 * 通常由外部平台同步触发，也支持手动录入。
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN, ROLES.TEST_ENGINEER, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { externalId, title, severity, relatedVersion } = req.body;
    if (!externalId || !title) {
      throw new AppError('外部缺陷ID(externalId)和标题(title)为必填项', 400, 'VALIDATION_ERROR');
    }

    const fields = {
      [DEFECT_FIELDS.externalId]: externalId,
      [DEFECT_FIELDS.title]: title,
      [DEFECT_FIELDS.status]: '待修复',
      [DEFECT_FIELDS.severity]: severity || '一般',
    };
    if (relatedVersion) fields[DEFECT_FIELDS.relatedVersion] = relatedVersion;

    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建缺陷记录失败', 500, 'CREATE_ERROR');

    res.status(201).json({ ok: true, data: { recordId: result.data.recordId } });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/defects/:id - 更新缺陷记录
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.TEST_ENGINEER, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { title, status, severity, relatedVersion } = req.body;
    const fields = {};
    if (title) fields[DEFECT_FIELDS.title] = title;
    if (status) fields[DEFECT_FIELDS.status] = status;
    if (severity) fields[DEFECT_FIELDS.severity] = severity;
    if (relatedVersion) fields[DEFECT_FIELDS.relatedVersion] = relatedVersion;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新缺陷记录失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/defects/:id - 删除缺陷记录
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除缺陷记录失败', 500, 'DELETE_ERROR');

    res.json({ ok: true, message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

function transformRecord(record) {
  if (!record || !record.fields) return null;
  const f = record.fields;
  return {
    id: record.recordId,
    externalId: f[DEFECT_FIELDS.externalId],
    title: f[DEFECT_FIELDS.title],
    status: f[DEFECT_FIELDS.status],
    severity: f[DEFECT_FIELDS.severity],
    relatedVersion: f[DEFECT_FIELDS.relatedVersion],
  };
}

function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;
