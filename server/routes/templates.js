/**
 * 发布模板 API 路由
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '发布模板表');

const TEMPLATE_FIELDS = {
  name: '模板名称',
  description: '模板说明',
  content: '模板内容',
  variables: '模板变量',
  createdBy: '创建者',
};

/**
 * GET /api/templates - 列表
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await repo.list(req.query);
    res.json({
      ok: result.ok,
      data: result.ok ? transformRecords(result.data.records) : undefined,
      error: result.error,
    });
  } catch (err) { next(err); }
});

/**
 * GET /api/templates/:id - 详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('模板不存在', 404, 'NOT_FOUND');
    res.json({
      ok: true,
      data: transformRecord(result.data),
    });
  } catch (err) { next(err); }
});

/**
 * POST /api/templates - 创建
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const { name, description, content, variables } = req.body;
    if (!name) throw new AppError('模板名称为必填项', 400, 'VALIDATION_ERROR');

    const fields = {
      [TEMPLATE_FIELDS.name]: name,
      [TEMPLATE_FIELDS.description]: description || '',
      [TEMPLATE_FIELDS.content]: content || '',
      [TEMPLATE_FIELDS.variables]: variables || '',
      [TEMPLATE_FIELDS.createdBy]: req.user.name,
    };
    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建模板失败', 500, 'CREATE_ERROR');

    res.status(201).json({
      ok: true,
      data: { recordId: result.data.recordId },
    });
  } catch (err) { next(err); }
});

/**
 * PUT /api/templates/:id - 更新
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const { name, description, content, variables } = req.body;
    const fields = {};
    if (name) fields[TEMPLATE_FIELDS.name] = name;
    if (description) fields[TEMPLATE_FIELDS.description] = description;
    if (content) fields[TEMPLATE_FIELDS.content] = content;
    if (variables) fields[TEMPLATE_FIELDS.variables] = variables;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新模板失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) { next(err); }
});

/**
 * DELETE /api/templates/:id - 删除
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除模板失败', 500, 'DELETE_ERROR');

    res.json({ ok: true, message: '删除成功' });
  } catch (err) { next(err); }
});

// ============================================================
//  工具函数
// ============================================================

function transformRecord(record) {
  if (!record || !record.fields) return null;
  const f = record.fields;
  return {
    id: record.recordId,
    name: f[TEMPLATE_FIELDS.name],
    description: f[TEMPLATE_FIELDS.description],
    content: f[TEMPLATE_FIELDS.content],
    variables: f[TEMPLATE_FIELDS.variables],
    createdBy: f[TEMPLATE_FIELDS.createdBy],
  };
}

function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;
