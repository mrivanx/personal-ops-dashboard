# Apple Bridge Setup Guide

## 已配置的 Apple 服务

### 1. Apple Contacts (CardDAV 模式) ✅

**配置状态:** 已配置 iCloud CardDAV

- **服务器:** https://contacts.icloud.com
- **用户名:** xfan213@163.com
- **密码:** App-specific password (已配置)

**注意:** 当前 CardDAV 实现处于基础连接阶段，完整的 vCard 解析需要进一步开发。

### 2. Apple Calendar ⏳

**配置状态:** 等待本地代理

**需要运行的代理:**
```bash
# 方法1: 使用 npx (如果已发布)
npx @personal-ops/apple-bridge --port 3456

# 方法2: 本地开发
# 克隆 apple-bridge 仓库并运行
git clone https://github.com/your-org/apple-bridge.git
cd apple-bridge
npm install
npm start -- --port 3456
```

**环境变量:**
```
APPLE_CALENDAR_AGENT_ENDPOINT=http://localhost:3456
```

### 3. Apple Reminders ⏳

**配置状态:** 等待本地代理 (与 Calendar 共享同一代理)

**环境变量:**
```
APPLE_REMINDERS_AGENT_ENDPOINT=http://localhost:3456
```

## Apple Bridge 代理功能

本地代理需要提供以下 HTTP 端点：

### GET /events
返回 Apple Calendar 事件列表

### GET /reminders
返回 Apple Reminders 任务列表

### GET /contacts  
返回 Apple Contacts 联系人列表 (如果使用本地代理而非 CardDAV)

## macOS 权限设置

首次运行代理时，需要在 macOS 系统偏好设置中授权：

1. **系统偏好设置** → **安全性与隐私** → **隐私**
2. **日历** → 勾选你的终端/Node.js 应用
3. **提醒事项** → 勾选你的终端/Node.js 应用
4. **通讯录** → 勾选你的终端/Node.js 应用

## 故障排除

### CardDAV 连接失败
- 确认使用的是 App-specific password，不是 Apple ID 主密码
- 在 Apple ID 账户设置中生成: https://appleid.apple.com
- 账户 → 安全 → App-specific Passwords

### 本地代理无法连接
- 确认代理运行在 3456 端口: `lsof -i :3456`
- 检查防火墙设置
- 确认已授予 macOS 系统权限

## 当前状态总结

| 服务 | 状态 | 说明 |
|------|------|------|
| Apple Contacts | 🟡 部分就绪 | CardDAV 已配置，vCard 解析待完成 |
| Apple Calendar | 🔴 需要代理 | 等待本地代理启动 |
| Apple Reminders | 🔴 需要代理 | 等待本地代理启动 |
