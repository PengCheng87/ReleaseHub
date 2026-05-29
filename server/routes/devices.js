/**
 * 设备配置管理 API 路由
 *
 * 设备与产品、硬件版本、软件版本的关联关系管理。
 * 通过部署位置、客户信息等字段追踪设备实际部署情况。
 */

const express = require('express');
const config = require('../config');
const { BitableRepository } = require('../services/bitable');
const { AppError } = require('../middleware/error');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');

const router = express.Router();
const repo = new BitableRepository(config.bitable.baseId, '设备配置表');

const DEVICE_FIELDS = {
  serial: '设备编号',
  type: '设备类型',
  product: '所属产品',
  location: '部署位置',
  hwVersion: '硬件版本',
  swVersion: '软件版本',
  maintainer: '维护人',
  customer: '客户信息',
  province: '省份',
  city: '城市',
  address: '详细地址',
};

/**
 * GET /api/devices - 设备列表（分页+搜索+筛选）
 */
router.get('/', async (req, res, next) => {
  try {
    const { pageSize = 20, pageToken, keyword, filter } = req.query;
    if (keyword) {
      const result = await repo.search(keyword, [DEVICE_FIELDS.serial, DEVICE_FIELDS.type, DEVICE_FIELDS.customer], pageSize);
      return res.json({
        ok: result.ok,
        data: result.ok ? transformRecords(result.data.records) : undefined,
        error: result.error,
      });
    }
    const result = await repo.list({ pageSize, pageToken, filter });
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
 * GET /api/devices/:id - 设备详情
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await repo.get(req.params.id);
    if (!result.ok) throw new AppError('设备不存在', 404, 'NOT_FOUND');
    res.json({ ok: true, data: transformRecord(result.data) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/devices - 创建设备记录
 */
router.post('/', authMiddleware, requireRole(ROLES.ADMIN, ROLES.FIELD_LEAD, ROLES.FIELD_SERVICE), async (req, res, next) => {
  try {
    const { serial, type, product, location, hwVersion, swVersion, maintainer, customer, province, city, address } = req.body;
    if (!serial) {
      throw new AppError('设备编号(serial)为必填项', 400, 'VALIDATION_ERROR');
    }

    if (location && !['内部', '外部'].includes(location)) {
      throw new AppError('部署位置(location)只能是"内部"或"外部"', 400, 'VALIDATION_ERROR');
    }

    const fields = {
      [DEVICE_FIELDS.serial]: serial,
      [DEVICE_FIELDS.type]: type || '',
      [DEVICE_FIELDS.location]: location || '内部',
      [DEVICE_FIELDS.maintainer]: maintainer || req.user.name,
      [DEVICE_FIELDS.customer]: customer || '',
      [DEVICE_FIELDS.province]: province || '',
      [DEVICE_FIELDS.city]: city || '',
      [DEVICE_FIELDS.address]: address || '',
    };
    if (product) fields[DEVICE_FIELDS.product] = product;
    if (hwVersion) fields[DEVICE_FIELDS.hwVersion] = hwVersion;
    if (swVersion) fields[DEVICE_FIELDS.swVersion] = swVersion;

    const result = await repo.create(fields);
    if (!result.ok) throw new AppError('创建设备记录失败', 500, 'CREATE_ERROR');

    res.status(201).json({ ok: true, data: { recordId: result.data.recordId } });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/devices/:id - 更新设备
 */
router.put('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.FIELD_LEAD, ROLES.FIELD_SERVICE), async (req, res, next) => {
  try {
    const { serial, type, product, location, hwVersion, swVersion, maintainer, customer, province, city, address } = req.body;

    if (location && !['内部', '外部'].includes(location)) {
      throw new AppError('部署位置(location)只能是"内部"或"外部"', 400, 'VALIDATION_ERROR');
    }

    const fields = {};
    if (serial) fields[DEVICE_FIELDS.serial] = serial;
    if (type) fields[DEVICE_FIELDS.type] = type;
    if (product) fields[DEVICE_FIELDS.product] = product;
    if (location) fields[DEVICE_FIELDS.location] = location;
    if (hwVersion) fields[DEVICE_FIELDS.hwVersion] = hwVersion;
    if (swVersion) fields[DEVICE_FIELDS.swVersion] = swVersion;
    if (maintainer) fields[DEVICE_FIELDS.maintainer] = maintainer;
    if (customer) fields[DEVICE_FIELDS.customer] = customer;
    if (province) fields[DEVICE_FIELDS.province] = province;
    if (city) fields[DEVICE_FIELDS.city] = city;
    if (address) fields[DEVICE_FIELDS.address] = address;

    const result = await repo.update(req.params.id, fields);
    if (!result.ok) throw new AppError('更新设备失败', 500, 'UPDATE_ERROR');

    res.json({ ok: true, message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/devices/:id - 删除设备
 */
router.delete('/:id', authMiddleware, requireRole(ROLES.ADMIN, ROLES.FIELD_LEAD, ROLES.FIELD_SERVICE), async (req, res, next) => {
  try {
    const result = await repo.delete(req.params.id);
    if (!result.ok) throw new AppError('删除设备失败', 500, 'DELETE_ERROR');

    res.json({ ok: true, message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/devices/stats/summary - 设备统计概览
 */
router.get('/stats/summary', async (req, res, next) => {
  try {
    const result = await repo.list({ pageSize: 100 });
    if (!result.ok) {
      // Bitable 未配置或无数据时返回空统计
      return res.json({ ok: true, data: { total: 0, internal: 0, external: 0 } });
    }

    const records = result.data.records || [];
    const total = records.length;
    const internal = records.filter(r => r.fields?.[DEVICE_FIELDS.location] === '内部').length;
    const external = records.filter(r => r.fields?.[DEVICE_FIELDS.location] === '外部').length;

    res.json({
      ok: true,
      data: { total, internal, external },
    });
  } catch (err) {
    next(err);
  }
});

function transformRecord(record) {
  if (!record || !record.fields) return null;
  const f = record.fields;
  return {
    id: record.recordId,
    serial: f[DEVICE_FIELDS.serial],
    type: f[DEVICE_FIELDS.type],
    product: f[DEVICE_FIELDS.product],
    location: f[DEVICE_FIELDS.location],
    hwVersion: f[DEVICE_FIELDS.hwVersion],
    swVersion: f[DEVICE_FIELDS.swVersion],
    maintainer: f[DEVICE_FIELDS.maintainer],
    customer: f[DEVICE_FIELDS.customer],
    province: f[DEVICE_FIELDS.province],
    city: f[DEVICE_FIELDS.city],
    address: f[DEVICE_FIELDS.address],
  };
}

function transformRecords(records) {
  return (records || []).map(transformRecord);
}

module.exports = router;
