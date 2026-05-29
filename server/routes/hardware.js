/**
 * 硬件版本管理 API 路由
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '硬件版本表');

const HARDWARE_FIELDS = {
  version: '硬件版本号',
  name: '硬件名称',
  features: '主要特征',
  status: '发布状态',
};

/**
 * GET /api/hardware - 硬件版本列表
 */
router.get('/', async (req, res, next) => {
  try {
    const { pageSize = 20, pageToken, keyword } = req.query;
    if (keyword) {
      const result = await repo.search(keyword, [HARDWARE_FIELDS.version, HARDWARE_FIELDS.name], pageSize);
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
 * GET /api/hardware/:id - 硬件版本详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('硬件版本不存在', 404, 'NOT_FOUND');
    res.json({ ok: true, data: transformRecord(result.data) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/hardware - 创建硬件版本
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { version, name, features } = req.body;
    if (!version || !name) {
      throw new AppError('硬件版本号(version)和硬件名称(name)为必填项', 400, 'VALIDATION_ERROR');
    }

    const fields = {
      [HARDWARE_FIELDS.version]: version,
      [HARDWARE_FIELDS.name]: name,
      [HARDWARE_FIELDS.features]: features || '',
      [HARDWARE_FIELDS.status]: '已发布',
    };

    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建硬件版本失败', 500, 'CREATE_ERROR');

    res.status(201).json({ ok: true, data: { recordId: result.data.recordId } });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/hardware/:id - 更新硬件版本
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { version, name, features, status } = req.body;
    const fields = {};
    if (version) fields[HARDWARE_FIELDS.version] = version;
    if (name) fields[HARDWARE_FIELDS.name] = name;
    if (features) fields[HARDWARE_FIELDS.features] = features;
    if (status) fields[HARDWARE_FIELDS.status] = status;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新硬件版本失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/hardware/:id - 删除硬件版本
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除硬件版本失败', 500, 'DELETE_ERROR');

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
    version: f[HARDWARE_FIELDS.version],
    name: f[HARDWARE_FIELDS.name],
    features: f[HARDWARE_FIELDS.features],
    status: f[HARDWARE_FIELDS.status],
  };
}

function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;
