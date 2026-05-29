/**
 * 角色权限管理 API 路由
 *
 * 基于 RBAC 模型的角色与权限点管理。
 * 权限点以 JSON 数组格式存储在飞书多维表格中。
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '角色权限表');

const ROLE_FIELDS = {
  name: '角色名称',
  code: '角色编码',
  permissions: '权限点集合',
  dataScope: '数据范围',
  description: '描述',
};

/**
 * GET /api/roles - 角色列表
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await repo.list(req.query);
    res.json({
      ok: result.ok,
      data: result.ok ? transformRecords(result.data.records) : undefined,
      error: result.error,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/roles/:id - 角色详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('角色不存在', 404, 'NOT_FOUND');
    res.json({ ok: true, data: transformRecord(result.data) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/roles - 创建角色
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const { name, code, permissions, dataScope, description } = req.body;
    if (!name || !code) {
      throw new AppError('角色名称(name)和角色编码(code)为必填项', 400, 'VALIDATION_ERROR');
    }

    if (dataScope && !['全部数据', '部门数据', '个人数据', '自定义范围'].includes(dataScope)) {
      throw new AppError('数据范围无效', 400, 'VALIDATION_ERROR');
    }

    const fields = {
      [ROLE_FIELDS.name]: name,
      [ROLE_FIELDS.code]: code,
      [ROLE_FIELDS.permissions]: permissions ? JSON.stringify(permissions) : '[]',
      [ROLE_FIELDS.dataScope]: dataScope || '个人数据',
      [ROLE_FIELDS.description]: description || '',
    };

    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建角色失败', 500, 'CREATE_ERROR');

    res.status(201).json({ ok: true, data: { recordId: result.data.recordId } });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/roles/:id - 更新角色
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const { name, code, permissions, dataScope, description } = req.body;

    if (dataScope && !['全部数据', '部门数据', '个人数据', '自定义范围'].includes(dataScope)) {
      throw new AppError('数据范围无效', 400, 'VALIDATION_ERROR');
    }

    const fields = {};
    if (name) fields[ROLE_FIELDS.name] = name;
    if (code) fields[ROLE_FIELDS.code] = code;
    if (permissions) fields[ROLE_FIELDS.permissions] = JSON.stringify(permissions);
    if (dataScope) fields[ROLE_FIELDS.dataScope] = dataScope;
    if (description) fields[ROLE_FIELDS.description] = description;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新角色失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/roles/:id - 删除角色
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除角色失败', 500, 'DELETE_ERROR');

    res.json({ ok: true, message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

function transformRecord(record) {
  if (!record || !record.fields) return null;
  const f = record.fields;
  let permissions = [];
  try { permissions = JSON.parse(f[ROLE_FIELDS.permissions] || '[]'); } catch (_) {}

  return {
    id: record.recordId,
    name: f[ROLE_FIELDS.name],
    code: f[ROLE_FIELDS.code],
    permissions,
    dataScope: f[ROLE_FIELDS.dataScope],
    description: f[ROLE_FIELDS.description],
  };
}

function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;
