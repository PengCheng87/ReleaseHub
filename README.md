# ReleaseHub 软件发布更新管理平台

## 项目结构

```
ReleaseHub/
├── src/
│   ├── index.js           # 应用入口
│   └── feishu.js          # 飞书集成模块
├── scripts/
│   └── feishu-notify.js   # CLI 发布通知脚本
├── .env.example           # 环境变量模板
├── package.json
└── README.md
```

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置飞书应用

1. 在 [飞书开放平台](https://open.feishu.cn) 创建**企业自建应用**
2. 获取 `App ID` 和 `App Secret`
3. 将应用添加到你想要接收通知的群聊
4. 获取群聊的 `chat_id`：
   ```bash
   npx lark-cli search group --query "群名"
   ```

### 3. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 填入凭证
```

### 4. 授权登录

```bash
npx lark-cli auth login
```

### 5. 发送测试通知

```bash
npm run feishu:notify -- --app "MyApp" --version "v1.0.0" --notes "修复了若干 bug"
```

## 飞书 CLI 常用命令

```bash
# 授权登录
npx lark-cli auth login

# 搜索群聊
npx lark-cli search group --query "关键词"

# 发送消息
npx lark-cli send message --chat_id "oc_xxx" --text "你好"

# 查看所有命令
npx lark-cli help
```

## 环境变量

| 变量 | 说明 | 必填 |
|------|------|------|
| `FEISHU_APP_ID` | 飞书应用 App ID | 是 |
| `FEISHU_APP_SECRET` | 飞书应用 App Secret | 是 |
| `FEISHU_DEFAULT_CHAT_ID` | 默认通知群聊 ID | 否 |
| `FEISHU_ENABLED` | 启用飞书通知（设为 `true`） | 否 |

## 发布流程

```bash
# 1. 打标签
git tag v1.2.0

# 2. 发送发布通知到飞书
FEISHU_ENABLED=true npm run feishu:notify -- \
  --app "DTLS-P2P" \
  --version "v1.2.0" \
  --channel "stable" \
  --platform "Windows" \
  --notes "- 新增自动重连\n- 优化 UDP 性能\n- 修复内存泄漏" \
  --download "https://github.com/xxx/releases/v1.2.0"
```
