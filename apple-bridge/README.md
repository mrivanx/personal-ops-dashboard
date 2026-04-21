# Apple Bridge

macOS 本地代理，为 Personal Ops Dashboard 提供 Apple Calendar、Reminders 和 Contacts 的访问。

## 安装

无需安装，直接使用 Node.js 运行：

```bash
cd apple-bridge
node index.js --port 3456
```

## 配置

Dashboard 项目中的 `.env.local` 已配置：

```bash
APPLE_CALENDAR_AGENT_ENDPOINT=http://localhost:3456
APPLE_REMINDERS_AGENT_ENDPOINT=http://localhost:3456
APPLE_CONTACTS_AGENT_ENDPOINT=http://localhost:3456
```

## 权限设置

首次运行时，需要在 macOS 系统偏好设置中授权：

1. 打开 **系统偏好设置** → **安全性与隐私** → **隐私**
2. **日历** → 勾选你的终端应用（如 Terminal、iTerm2 或 VS Code）
3. **提醒事项** → 勾选你的终端应用

## 可用端点

| 端点 | 方法 | 描述 | 状态 |
|------|------|------|------|
| `/health` | GET | 健康检查和权限状态 | ✅ 可用 |
| `/events` | GET | 获取日历事件 | ⚠️ 需要 Calendar 应用运行 |
| `/reminders` | GET | 获取提醒事项 | ✅ 可用 |

### 查询参数

**`/events`**
- `since`: 起始日期 (ISO 格式)
- `limit`: 最大返回数量 (默认 100)

**`/reminders`**
- `completed`: 是否包含已完成 (true/false)
- `limit`: 最大返回数量 (默认 100)

## 示例响应

```json
// GET /events
{
  "events": [
    {
      "id": "event-uid-123",
      "title": "Team Meeting",
      "startDate": "Monday, January 15, 2024 at 10:00:00 AM",
      "endDate": "Monday, January 15, 2024 at 11:00:00 AM",
      "calendar": "Work",
      "allDay": false,
      "location": "Conference Room A"
    }
  ],
  "total": 1
}
```

```json
// GET /reminders
{
  "reminders": [
    {
      "id": "x-apple-reminder://...",
      "title": "Buy groceries",
      "notes": "Milk, eggs, bread",
      "dueDate": "Monday, January 15, 2024 at 6:00:00 PM",
      "list": "Personal",
      "completed": false,
      "priority": 5
    }
  ],
  "total": 1
}
```

## 使用步骤

### 1. 启动代理

```bash
cd apple-bridge
node index.js --port 3456
```

代理将自动启动 Reminders 应用。

### 2. 对于 Calendar 支持

由于 Calendar 应用需要 GUI，使用前请确保：
- macOS 已登录图形界面
- Calendar 应用已手动打开一次
- 代理已获得日历权限

### 3. 测试连接

```bash
# 健康检查
curl http://localhost:3456/health

# 获取提醒事项
curl http://localhost:3456/reminders

# 获取日历事件（需要 Calendar 运行）
curl http://localhost:3456/events
```

## 故障排除

### "Execution error" 或权限错误

确保在系统偏好设置中授予了日历和提醒事项的访问权限。

### Calendar 返回 "Application isn't running"

- Calendar 应用需要图形界面环境
- 在 headless 服务器上无法运行
- 解决方案：手动打开 Calendar 应用后再查询

### 没有数据返回

检查：
1. Apple Calendar 应用中有事件
2. Apple Reminders 应用中有任务
3. 权限已正确授予

### 端口被占用

更换端口：
```bash
node index.js --port 3457
```

然后更新 `.env.local` 中的端口号。

## 技术说明

此代理使用 AppleScript 与 macOS EventKit 框架通信：
- Calendar 数据通过 `tell application "Calendar"` 获取
- Reminders 数据通过 `tell application "Reminders"` 获取
- 代理会自动启动 Reminders 应用
- Calendar 应用由于需要 GUI，需要手动启动

## 当前状态

✅ **Reminders**: 完全可用，自动启动应用  
⚠️ **Calendar**: 可用，但需要手动启动 Calendar 应用  
🔴 **Contacts**: 建议使用 CardDAV（已配置）
