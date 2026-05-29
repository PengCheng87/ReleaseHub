# ReleaseHub API 文档

## 基础

- **Base URL**: `http://localhost:3000/api`
- **响应格式**: 所有响应均为 JSON，成功 `{ ok: true, data: {...} }`，失败 `{ ok: false, error: { code, message } }`
- **认证方式**: `Authorization: Bearer <JWT_TOKEN>`

---

## 认证接口 (`/api/auth`)

飞书 OAuth 登录 + JWT 认证。

### 获取登录 URL

```http
GET /api/auth/login
```

**响应**:
```json
{ "ok": true, "data": { "url": "https://accounts.feishu.cn/open-apis/authen/v1/authorize?app_id=xxx&redirect_uri=xxx" } }
```

### OAuth 回调

```http
GET /api/auth/callback?code=xxx
```

**响应**:
```json
{ "ok": true, "data": { "token": "eyJ...", "user": { "openId": "ou_xxx", "name": "张三", "avatar": "https://..." } } }
```

### 当前用户

```http
GET /api/auth/me
Authorization: Bearer eyJ...
```

**响应**:
```json
{ "ok": true, "data": { "user": { "openId": "ou_xxx", "name": "张三", "role": "user" } } }
```

### 刷新 Token

```http
POST /api/auth/refresh
Content-Type: application/json

{ "token": "eyJ..." }
```

### 登出

```http
POST /api/auth/logout
Authorization: Bearer eyJ...
```

---

## 版本发布 (`/api/releases`)

版本发布 CRUD + 审批工作流 + 版本对比。

### 列表查询

```http
GET /api/releases?pageSize=20&pageToken=&keyword=&filter=&sort=
```

**查询参数**: `pageSize`(默认20) `pageToken` `keyword` `filter` `sort`

**响应**:
```json
{
  "ok": true,
  "data": {
    "records": [{
      "id": "rec_xxx", "name": "MyApp", "version": "v1.2.0",
      "channel": "stable", "platform": "Windows", "notes": "修复 bug",
      "downloadUrl": "https://...", "publisher": "张三", "status": "published",
      "approvalStatus": "已发布", "changeOrder": "CR-001", "scope": "适用于所有设备",
      "svnLink": "svn://...", "developers": [], "testers": [],
      "notesAttention": "注意事项", "testItems": "测试项清单"
    }],
    "pageToken": "xxx"
  }
}
```

### 获取详情

```http
GET /api/releases/:id
```

### 创建发布

```http
POST /api/releases
Authorization: Bearer eyJ...
Content-Type: application/json

{
  "name": "MyApp",              # 必填
  "version": "v1.2.0",          # 必填
  "channel": "stable",
  "platform": "Windows",
  "notes": "修复 bug",
  "downloadUrl": "https://...",
  "publisher": "张三",
  "changeOrder": "CR-001",
  "scope": "适用范围说明",
  "svnLink": "svn://...",
  "developers": ["ou_xxx"],
  "testers": ["ou_yyy"],
  "notesAttention": "需要同步升级硬件驱动",
  "testItems": "1. 功能测试\n2. 性能测试"
}
```

**权限**: `admin` / `publisher`

### 更新发布

```http
PUT /api/releases/:id
Authorization: Bearer eyJ...
Content-Type: application/json

{ "version": "v1.2.1", "notes": "修复更多 bug" }
```

### 删除发布

```http
DELETE /api/releases/:id
Authorization: Bearer eyJ...
```

**权限**: `admin`

### 版本对比

```http
GET /api/releases/compare?ids=rec_aaa,rec_bbb
```

**响应**:
```json
{
  "ok": true,
  "data": {
    "versions": [{ "id": "rec_aaa", "name": "MyApp", "version": "v1.2.0" }, { "id": "rec_bbb", "name": "MyApp", "version": "v1.3.0" }],
    "comparison": [{ "field": "version", "values": [{ "id": "rec_aaa", "value": "v1.2.0" }, { "id": "rec_bbb", "value": "v1.3.0" }], "changed": true }]
  }
}
```

### 提交审批

```http
PUT /api/releases/:id/submit
Authorization: Bearer eyJ...
```

状态流转: `draft` → `审批中`

### 审批通过

```http
PUT /api/releases/:id/approve
Authorization: Bearer eyJ...
```

**权限**: `admin`
状态流转: `审批中` → `已发布`
自动发送飞书通知。

### 审批驳回

```http
PUT /api/releases/:id/reject
Authorization: Bearer eyJ...
```

**权限**: `admin`
状态流转: `审批中` → `已撤销`

---

## 发布模板 (`/api/templates`)

发布模板 CRUD，支持变量替换（`{{变量名}}`）。

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/api/templates` | - |
| GET | `/api/templates/:id` | - |
| POST | `/api/templates` | `admin` |
| PUT | `/api/templates/:id` | `admin` |
| DELETE | `/api/templates/:id` | `admin` |

**创建示例**:
```json
{
  "name": "标准发布模板",
  "description": "用于 stable 版本",
  "content": "🚀 {{app}} {{version}} 发布\n📋 更新说明\n{{notes}}",
  "variables": "app,version,notes"
}
```

---

## 产品管理 (`/api/products`)

产品 CRUD。

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/api/products?keyword=&pageSize=&pageToken=` | - |
| GET | `/api/products/:id` | - |
| POST | `/api/products` | `admin` |
| PUT | `/api/products/:id` | `admin` |
| DELETE | `/api/products/:id` | `admin` |

**创建示例**:
```json
{
  "name": "数据同步软件",
  "code": "DS-2000",
  "owner": "ou_xxx",
  "category": "控制软件",
  "description": "用于设备间数据实时同步"
}
```

**category 可选值**: 控制软件 / 交互软件 / 驱动器软件 / 三维图像处理板软件

---

## 硬件版本 (`/api/hardware`)

硬件版本 CRUD。

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/api/hardware?keyword=&pageSize=&pageToken=` | - |
| GET | `/api/hardware/:id` | - |
| POST | `/api/hardware` | `admin` |
| PUT | `/api/hardware/:id` | `admin` |
| DELETE | `/api/hardware/:id` | `admin` |

**创建示例**:
```json
{
  "version": "HW-V2.0",
  "name": "主控板 V2",
  "features": "ARM Cortex-M4, 512KB Flash, 128KB RAM"
}
```

**status 可选值**: 开发中 / 已发布 / 已停产

---

## 缺陷关联 (`/api/defects`)

缺陷记录 CRUD + 搜索。缺陷数据可同步自外部平台（Jira / Tapd）。

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/api/defects?keyword=&pageSize=&pageToken=` | - |
| GET | `/api/defects/:id` | - |
| POST | `/api/defects` | `admin` / `publisher` |
| PUT | `/api/defects/:id` | `admin` / `publisher` |
| DELETE | `/api/defects/:id` | `admin` |

**severity 可选值**: 严重 / 一般 / 轻微
**status 可选值**: 待修复 / 已修复 / 关闭

---

## 设备配置 (`/api/devices`)

设备配置 CRUD + 统计。关联产品、硬件版本、软件版本。

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/api/devices?keyword=&pageSize=&pageToken=&filter=` | - |
| GET | `/api/devices/stats/summary` | - |
| GET | `/api/devices/:id` | - |
| POST | `/api/devices` | `admin` |
| PUT | `/api/devices/:id` | `admin` |
| DELETE | `/api/devices/:id` | `admin` |

**创建示例**:
```json
{
  "serial": "SN-2024-001",
  "type": "数据采集器",
  "product": "rec_xxx",
  "location": "外部",
  "hwVersion": "rec_yyy",
  "swVersion": "rec_zzz",
  "maintainer": "李四",
  "customer": "某科技公司",
  "province": "广东省",
  "city": "深圳市",
  "address": "南山区科技园"
}
```

**stats/summary 响应**:
```json
{ "ok": true, "data": { "total": 50, "internal": 20, "external": 30 } }
```

---

## 角色权限 (`/api/roles`)

基于 RBAC 的角色管理。

| 方法 | 路径 | 权限 |
|------|------|------|
| GET | `/api/roles` | - |
| GET | `/api/roles/:id` | - |
| POST | `/api/roles` | `admin` |
| PUT | `/api/roles/:id` | `admin` |
| DELETE | `/api/roles/:id` | `admin` |

**创建示例**:
```json
{
  "name": "系统管理员",
  "code": "ROLE_ADMIN",
  "permissions": ["release.create", "release.approve", "user.manage"],
  "dataScope": "全部数据",
  "description": "系统管理员，拥有全部权限"
}
```

**dataScope 可选值**: 全部数据 / 部门数据 / 个人数据 / 自定义范围

---

## 错误码

| 错误码 | 说明 |
|--------|------|
| `MISSING_TOKEN` | 缺少授权令牌 |
| `INVALID_TOKEN_FORMAT` | 令牌格式错误 |
| `INVALID_TOKEN` | 令牌无效或已过期 |
| `UNAUTHORIZED` | 未认证 |
| `FORBIDDEN` | 权限不足 |
| `VALIDATION_ERROR` | 请求数据验证失败 |
| `NOT_FOUND` | 资源不存在 |
| `INVALID_TRANSITION` | 审批状态流转不合法 |
| `INTERNAL_ERROR` | 服务器内部错误 |

---

## 健康检查

```http
GET /api/health
```

```json
{ "ok": true, "timestamp": "2025-01-01T00:00:00.000Z" }
```
