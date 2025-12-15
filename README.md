# Agent Builder Web

一个强大的AI Agent可视化构建平台，使用Vue 3 + TypeScript开发。

## ✨ 功能特性

### 🧠 LLM管理
- 支持多种LLM提供商（OpenAI、Anthropic、Azure、本地模型）
- 配置模型参数（Temperature、Max Tokens、Top P等）
- API密钥安全管理
- **导出功能**：支持单个或批量导出LLM配置为JSON格式

### ⚡ Node管理
- 预定义多种节点类型（输入、输出、LLM、提示词、条件、循环等）
- 自定义节点创建
- 配置节点输入/输出端口
- 参数化节点配置
- **导出功能**：支持单个或批量导出Node配置为JSON格式

### 🤖 Agent管理
- 可视化Graph编辑器
- 拖拽式节点编排
- 实时节点连接
- 节点属性配置面板
- Agent版本管理
- **导入/导出功能**：支持JSON和YAML格式的Agent配置导入导出

### 📋 任务管理
- 任务创建和调度
- **启动/停止任务**：支持启动等待中的任务，停止运行中的任务
- 实时状态监控（等待中/运行中/已完成/失败）
- 任务优先级设置
- 执行日志查看
- 任务重试和取消
- **导出功能**：支持单个或批量导出任务数据（包含完整日志）为JSON格式

## 🚀 快速开始

### 环境要求
- Node.js >= 18.0.0
- npm >= 9.0.0
- 后端API服务（默认：http://localhost:8000）

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000

### 构建生产版本

```bash
npm run build
```

### API配置

开发环境下，前端通过Vite代理访问后端API（默认代理到 http://localhost:8000）。

如需修改后端地址，编辑 `vite.config.ts` 中的 proxy 配置：

```typescript
proxy: {
  '/api': {
    target: 'http://your-backend-url:port',
    changeOrigin: true
  }
}
```

## 📁 项目结构

```
agent-builder/
├── src/
│   ├── components/          # 组件
│   │   ├── layout/          # 布局组件
│   │   └── flow/            # 流程图组件
│   ├── views/               # 页面视图
│   │   ├── llm/             # LLM管理
│   │   ├── nodes/           # Node管理
│   │   ├── agents/          # Agent管理
│   │   └── tasks/           # 任务管理
│   ├── stores/              # Pinia状态管理
│   ├── router/              # 路由配置
│   ├── types/               # TypeScript类型
│   └── styles/              # 全局样式
├── public/                  # 静态资源
└── index.html               # 入口HTML
```

## 🛠️ 技术栈

- **框架**: Vue 3 (Composition API)
- **语言**: TypeScript
- **构建工具**: Vite
- **状态管理**: Pinia
- **路由**: Vue Router
- **HTTP客户端**: Axios
- **流程图**: Vue Flow
- **样式**: CSS Variables + Scoped CSS

## 🔌 API接口

项目已集成完整的API服务层，位于 `src/api/` 目录：

| 文件 | 说明 |
|------|------|
| `index.ts` | Axios实例配置、请求/响应拦截器 |
| `llm.ts` | LLM配置相关接口 |
| `node.ts` | Node节点相关接口 |
| `agent.ts` | Agent相关接口 |
| `task.ts` | 任务管理相关接口 |

### API接口规范

所有接口遵循RESTful规范，响应格式：

```json
{
  "code": 0,
  "message": "success",
  "data": { ... }
}
```

## 🎨 设计风格

采用深色主题赛博朋克风格设计：
- 主色调：青色 (#00d9ff)
- 强调色：粉红 (#ff3d71)
- 深色背景配合霓虹光效
- 流畅的动画过渡效果

## 📝 使用指南

### 创建LLM配置
1. 进入"LLM管理"页面
2. 点击"新建LLM配置"
3. 选择提供商和模型
4. 配置API密钥和参数
5. 保存配置

### 创建Node节点
1. 进入"Node管理"页面
2. 点击"新建Node"
3. 设置节点类型和描述
4. 配置输入/输出端口
5. 添加参数定义

### 构建Agent
1. 进入"Agent管理"页面
2. 点击"创建Agent"
3. 在可视化编辑器中：
   - 从左侧拖拽节点到画布
   - 连接节点端口
   - 配置节点参数
4. 保存Agent

### 导入/导出Agent
**导入Agent：**
1. 在"Agent管理"页面点击"导入Agent"按钮
2. 选择JSON或YAML格式的Agent配置文件
3. 系统会自动解析并预览配置信息
4. 确认后点击"确认导入"，系统会创建新的Agent

**导出Agent：**
1. 在Agent卡片上点击导出图标（下载图标）
2. 系统会自动下载JSON格式的Agent配置文件

### 导出其他模块
**LLM配置导出：**
- 单个导出：在LLM卡片上点击导出图标
- 批量导出：点击页面头部的"导出全部"按钮

**Node节点导出：**
- 单个导出：在Node卡片上点击导出图标
- 批量导出：点击页面头部的"导出全部"按钮

**任务导出：**
- 单个导出：在任务卡片上点击导出图标（包含完整日志）
- 批量导出：点击页面头部的"导出全部"按钮

### 任务操作
**启动任务：**
- 在任务卡片或详情面板中，点击"启动"按钮（▶图标）
- 仅等待中（pending）状态的任务可以启动
- 启动后任务状态变为运行中（running）

**停止任务：**
- 在任务卡片或详情面板中，点击"停止"按钮（⏹图标）
- 仅运行中（running）状态的任务可以停止
- 停止后任务状态变为已取消（cancelled）

**重试任务：**
- 在任务卡片或详情面板中，点击"重试"按钮（🔄图标）
- 失败（failed）或已完成（completed）的任务可以重试
- 重试后任务状态变为等待中（pending），可重新启动

**配置文件格式：**
```json
{
  "name": "Agent名称",
  "description": "Agent描述",
  "version": "1.0.0",
  "status": "draft",
  "nodes": [...],
  "edges": [...],
  "llmId": null
}
```

示例配置文件位于 `public/example-agent.json`

## 📄 License

MIT License

