/**
 * 序列号管理 API 路由
 *
 * 流程：用服/工艺申请 → 序列号管理员录入 → 系统工程师审批删除
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const { authMiddleware, requireRole, ROLES } = require('../middleware/auth');
const { AppError } = require('../middleware/error');

const router = express.Router();
const FILE = path.join(__dirname, '..', '..', 'data', 'serials.json');

const DATA_DIR = path.dirname(FILE);
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function read() {
  try { if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, 'utf-8')); } catch (_) {}
  return [];
}
function write(d) { fs.writeFileSync(FILE, JSON.stringify(d, null, 2), 'utf-8'); }

// 生成设备编号
function genSerial() { return 'SN-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase(); }

/**
 * GET /api/serials - 序列号列表
 */
router.get('/', authMiddleware, (req, res) => {
  const { status, keyword } = req.query;
  let list = read();
  if (status) list = list.filter(s => s.status === status);
  if (keyword) {
    const kw = keyword.toLowerCase();
    list = list.filter(s => s.serial?.toLowerCase().includes(kw) || s.applicant?.toLowerCase().includes(kw) || s.customer?.toLowerCase().includes(kw));
  }
  res.json({ ok: true, data: list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});

/**
 * POST /api/serials/apply - 申请序列号（用服/工艺人员）
 */
router.post('/apply', authMiddleware, requireRole(ROLES.FIELD_SERVICE, ROLES.FIELD_LEAD, ROLES.PROCESS, ROLES.ADMIN), (req, res) => {
  const { customer, province, city, address, reason } = req.body;
  if (!customer) throw new AppError('客户信息为必填项', 400, 'VALIDATION_ERROR');

  const list = read();
  const record = {
    id: 'SERIAL-' + Date.now(),
    serial: null,
    applicant: req.user.name,
    applicantId: req.user.openId,
    customer, province: province || '', city: city || '', address: address || '',
    reason: reason || '',
    status: '待录入',
    createdAt: new Date().toISOString(),
  };
  list.push(record);
  write(list);
  res.status(201).json({ ok: true, data: record });
});

/**
 * POST /api/serials/:id/enter - 录入序列号（序列号管理员）
 */
router.post('/:id/enter', authMiddleware, requireRole(ROLES.SERIAL_ADMIN, ROLES.ADMIN), (req, res) => {
  const list = read();
  const idx = list.findIndex(s => s.id === req.params.id);
  if (idx === -1) throw new AppError('申请记录不存在', 404, 'NOT_FOUND');
  if (list[idx].status !== '待录入') throw new AppError('该申请已处理', 400, 'INVALID_STATUS');

  list[idx].serial = genSerial();
  list[idx].status = '已录入';
  list[idx].enteredBy = req.user.name;
  list[idx].enteredAt = new Date().toISOString();
  write(list);
  res.json({ ok: true, data: list[idx] });
});

/**
 * POST /api/serials/:id/request-delete - 申请删除序列号
 */
router.post('/:id/request-delete', authMiddleware, (req, res) => {
  const list = read();
  const idx = list.findIndex(s => s.id === req.params.id);
  if (idx === -1) throw new AppError('记录不存在', 404, 'NOT_FOUND');

  list[idx].deleteRequest = { by: req.user.name, at: new Date().toISOString(), reason: req.body.reason || '', status: '待审批' };
  write(list);
  res.json({ ok: true, message: '删除申请已提交，等待系统工程师审批' });
});

/**
 * POST /api/serials/:id/approve-delete - 审批删除序列号（系统工程师/管理员）
 */
router.post('/:id/approve-delete', authMiddleware, requireRole(ROLES.SYSTEM_ENGINEER, ROLES.ADMIN), (req, res) => {
  const list = read();
  const idx = list.findIndex(s => s.id === req.params.id);
  if (idx === -1) throw new AppError('记录不存在', 404, 'NOT_FOUND');
  if (!list[idx].deleteRequest) throw new AppError('没有待审批的删除申请', 400, 'NO_REQUEST');

  list.splice(idx, 1);
  write(list);
  res.json({ ok: true, message: '序列号已删除' });
});

module.exports = router;
