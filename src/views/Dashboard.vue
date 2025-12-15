<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useLLMStore } from '@/stores/llm'
import { useNodeStore } from '@/stores/node'
import { useAgentStore } from '@/stores/agent'
import { useTaskStore } from '@/stores/task'

const router = useRouter()
const llmStore = useLLMStore()
const nodeStore = useNodeStore()
const agentStore = useAgentStore()
const taskStore = useTaskStore()

// 页面加载时获取数据
onMounted(async () => {
  try {
    await Promise.all([
      llmStore.fetchList(),
      nodeStore.fetchList(),
      agentStore.fetchList(),
      taskStore.fetchStats()
    ])
  } catch (e) {
    console.error('获取数据失败', e)
  }
})

const stats = computed(() => [
  {
    title: 'LLM配置',
    count: llmStore.llmCount,
    icon: '🧠',
    color: '#ff3d71',
    path: '/llm'
  },
  {
    title: 'Node节点',
    count: nodeStore.nodeCount,
    icon: '⚡',
    color: '#00d9ff',
    path: '/nodes'
  },
  {
    title: 'Agent总数',
    count: agentStore.agentCount,
    icon: '🤖',
    color: '#00e676',
    path: '/agents'
  },
  {
    title: '运行任务',
    count: taskStore.stats.running,
    icon: '📋',
    color: '#ffaa00',
    path: '/tasks'
  }
])

const recentAgents = computed(() => {
  return agentStore.agents.slice(0, 5)
})

const quickActions = [
  { name: '新建LLM配置', icon: '➕', action: () => router.push('/llm') },
  { name: '创建Node', icon: '🔧', action: () => router.push('/nodes') },
  { name: '构建Agent', icon: '🚀', action: () => router.push('/agents') },
  { name: '查看任务', icon: '📋', action: () => router.push('/tasks') }
]
</script>

<template>
  <div class="dashboard">
    <!-- 欢迎区域 -->
    <section class="welcome-section">
      <div class="welcome-content">
        <h2 class="welcome-title">
          <span class="greeting">欢迎使用</span>
          <span class="brand">Agent Builder</span>
        </h2>
        <p class="welcome-desc">
          强大的AI Agent可视化构建平台，让您轻松创建、编排和管理智能代理
        </p>
      </div>
      <div class="welcome-decoration">
        <div class="orbit orbit-1"></div>
        <div class="orbit orbit-2"></div>
        <div class="core-sphere"></div>
      </div>
    </section>

    <!-- 统计卡片 -->
    <section class="stats-section">
      <div 
        v-for="(stat, index) in stats" 
        :key="stat.title"
        class="stat-card"
        :style="{ '--accent-color': stat.color, animationDelay: `${index * 0.1}s` }"
        @click="router.push(stat.path)"
      >
        <div class="stat-icon">{{ stat.icon }}</div>
        <div class="stat-info">
          <div class="stat-count">{{ stat.count }}</div>
          <div class="stat-title">{{ stat.title }}</div>
        </div>
        <div class="stat-glow"></div>
      </div>
    </section>

    <!-- 主内容区 -->
    <div class="content-grid">
      <!-- 快速操作 -->
      <section class="quick-actions card">
        <h3 class="section-title">
          <span class="title-icon">⚡</span>
          快速操作
        </h3>
        <div class="action-grid">
          <button 
            v-for="action in quickActions" 
            :key="action.name"
            class="action-btn"
            @click="action.action"
          >
            <span class="action-icon">{{ action.icon }}</span>
            <span class="action-name">{{ action.name }}</span>
          </button>
        </div>
      </section>

      <!-- 最近的Agent -->
      <section class="recent-agents card">
        <h3 class="section-title">
          <span class="title-icon">🤖</span>
          最近的Agent
        </h3>
        <div class="agent-list">
          <div 
            v-for="agent in recentAgents" 
            :key="agent.id"
            class="agent-item"
            @click="router.push(`/agents/${agent.id}/edit`)"
          >
            <div class="agent-icon">
              <span>{{ agent.name.charAt(0) }}</span>
            </div>
            <div class="agent-info">
              <div class="agent-name">{{ agent.name }}</div>
              <div class="agent-desc">{{ agent.description }}</div>
            </div>
            <div class="agent-status" :class="agent.status">
              {{ agent.status === 'active' ? '运行中' : agent.status === 'draft' ? '草稿' : '已归档' }}
            </div>
          </div>
          <div v-if="recentAgents.length === 0" class="empty-state">
            <span>暂无Agent，点击上方按钮创建</span>
          </div>
        </div>
      </section>

      <!-- 系统状态 -->
      <section class="system-status card">
        <h3 class="section-title">
          <span class="title-icon">📊</span>
          系统状态
        </h3>
        <div class="status-list">
          <div class="status-item">
            <span class="status-label">API连接</span>
            <span class="status-value online">
              <span class="status-dot"></span>
              正常
            </span>
          </div>
          <div class="status-item">
            <span class="status-label">内存使用</span>
            <span class="status-value">45%</span>
          </div>
          <div class="status-item">
            <span class="status-label">今日调用</span>
            <span class="status-value">1,234</span>
          </div>
          <div class="status-item">
            <span class="status-label">平均延迟</span>
            <span class="status-value">128ms</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  max-width: 1400px;
  margin: 0 auto;
}

/* 欢迎区域 */
.welcome-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 40px;
  margin-bottom: 32px;
  background: linear-gradient(135deg, rgba(0, 217, 255, 0.1) 0%, rgba(255, 61, 113, 0.05) 100%);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  position: relative;
  overflow: hidden;
}

.welcome-content {
  position: relative;
  z-index: 1;
}

.welcome-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 12px;
}

.greeting {
  font-size: 16px;
  font-weight: 400;
  color: var(--text-secondary);
}

.brand {
  font-size: 32px;
  font-weight: 700;
  background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.welcome-desc {
  font-size: 15px;
  color: var(--text-secondary);
  max-width: 500px;
}

.welcome-decoration {
  position: relative;
  width: 150px;
  height: 150px;
}

.orbit {
  position: absolute;
  border: 1px solid var(--color-primary);
  border-radius: 50%;
  opacity: 0.3;
}

.orbit-1 {
  width: 100%;
  height: 100%;
  animation: rotate 20s linear infinite;
}

.orbit-2 {
  width: 70%;
  height: 70%;
  top: 15%;
  left: 15%;
  border-color: var(--color-accent);
  animation: rotate 15s linear infinite reverse;
}

.core-sphere {
  position: absolute;
  width: 30px;
  height: 30px;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%);
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* 统计卡片 */
.stats-section {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 32px;
}

.stat-card {
  position: relative;
  padding: 24px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  overflow: hidden;
  animation: fadeIn 0.5s ease forwards;
  opacity: 0;
  transition: all var(--transition-normal);
}

.stat-card:hover {
  border-color: var(--accent-color);
  transform: translateY(-4px);
}

.stat-card:hover .stat-glow {
  opacity: 1;
}

.stat-glow {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: radial-gradient(circle at 30% 50%, var(--accent-color), transparent 70%);
  opacity: 0;
  transition: opacity var(--transition-normal);
  pointer-events: none;
  mix-blend-mode: overlay;
}

.stat-icon {
  font-size: 36px;
  line-height: 1;
}

.stat-info {
  flex: 1;
}

.stat-count {
  font-size: 32px;
  font-weight: 700;
  color: var(--accent-color);
  font-family: var(--font-mono);
}

.stat-title {
  font-size: 14px;
  color: var(--text-secondary);
  margin-top: 4px;
}

/* 内容网格 */
.content-grid {
  display: grid;
  grid-template-columns: 1fr 1.5fr 1fr;
  gap: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 20px;
}

.title-icon {
  font-size: 18px;
}

/* 快速操作 */
.action-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px 16px;
  background: var(--bg-elevated);
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.action-btn:hover {
  background: var(--bg-hover);
  transform: translateY(-2px);
}

.action-icon {
  font-size: 24px;
}

.action-name {
  font-size: 13px;
  color: var(--text-secondary);
}

/* 最近Agent */
.agent-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.agent-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.agent-item:hover {
  background: var(--bg-hover);
}

.agent-icon {
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
  color: var(--bg-deep);
}

.agent-info {
  flex: 1;
  min-width: 0;
}

.agent-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.agent-desc {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.agent-status {
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 4px;
  font-weight: 500;
}

.agent-status.active {
  background: rgba(0, 230, 118, 0.15);
  color: var(--color-success);
}

.agent-status.draft {
  background: rgba(255, 170, 0, 0.15);
  color: var(--color-warning);
}

.agent-status.archived {
  background: rgba(139, 155, 180, 0.15);
  color: var(--text-muted);
}

.empty-state {
  padding: 40px;
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
}

/* 系统状态 */
.status-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.status-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
}

.status-label {
  font-size: 13px;
  color: var(--text-secondary);
}

.status-value {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  font-family: var(--font-mono);
}

.status-value.online {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-success);
}

.status-dot {
  width: 8px;
  height: 8px;
  background: var(--color-success);
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
}

@media (max-width: 1200px) {
  .stats-section {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .content-grid {
    grid-template-columns: 1fr 1fr;
  }
  
  .system-status {
    grid-column: span 2;
  }
}

@media (max-width: 768px) {
  .stats-section {
    grid-template-columns: 1fr;
  }
  
  .content-grid {
    grid-template-columns: 1fr;
  }
  
  .system-status {
    grid-column: span 1;
  }
}
</style>


