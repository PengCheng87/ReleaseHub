/**
 * 产品管理 API 路由
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '产品表');

const PRODUCT_FIELDS = {
  name: '产品名称',
  code: '产品编码',
  owner: '产品负责人',
  category: '产品线分类',
  status: '状态',
  description: '描述',
};

/**
 * GET /api/products - 产品列表
 */
router.get('/', async (req, res, next) => {
  try {
    const { pageSize = 20, pageToken, keyword } = req.query;
    if (keyword) {
      const result = await repo.search(keyword, [PRODUCT_FIELDS.name, PRODUCT_FIELDS.code], pageSize);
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
 * GET /api/products/:id - 产品详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('产品不存在', 404, 'NOT_FOUND');
    res.json({ ok: true, data: transformRecord(result.data) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/products - 创建产品
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { name, code, owner, category, description } = req.body;
    if (!name || !code) {
      throw new AppError('产品名称(name)和产品编码(code)为必填项', 400, 'VALIDATION_ERROR');
    }

    const fields = {
      [PRODUCT_FIELDS.name]: name,
      [PRODUCT_FIELDS.code]: code,
      [PRODUCT_FIELDS.owner]: owner || '',
      [PRODUCT_FIELDS.category]: category || '',
      [PRODUCT_FIELDS.status]: '启用',
      [PRODUCT_FIELDS.description]: description || '',
    };

    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建产品失败', 500, 'CREATE_ERROR');

    res.status(201).json({ ok: true, data: { recordId: result.data.recordId } });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/products/:id - 更新产品
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const { name, code, owner, category, status, description } = req.body;
    const fields = {};
    if (name) fields[PRODUCT_FIELDS.name] = name;
    if (code) fields[PRODUCT_FIELDS.code] = code;
    if (owner) fields[PRODUCT_FIELDS.owner] = owner;
    if (category) fields[PRODUCT_FIELDS.category] = category;
    if (status) fields[PRODUCT_FIELDS.status] = status;
    if (description) fields[PRODUCT_FIELDS.description] = description;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新产品失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/products/:id - 删除产品
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.SYSTEM_ENGINEER), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除产品失败', 500, 'DELETE_ERROR');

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
    name: f[PRODUCT_FIELDS.name],
    code: f[PRODUCT_FIELDS.code],
    owner: f[PRODUCT_FIELDS.owner],
    category: f[PRODUCT_FIELDS.category],
    status: f[PRODUCT_FIELDS.status],
    description: f[PRODUCT_FIELDS.description],
  };
}

function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;
