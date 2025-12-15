<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useTaskStore } from '@/stores/task'
import { useAgentStore } from '@/stores/agent'
import { useErrorModal } from '@/composables/useErrorModal'
import type { Task, TaskStatus, TaskPriority } from '@/types/task'

const taskStore = useTaskStore()
const agentStore = useAgentStore()
const { showError, showWarning, showConfirm } = useErrorModal()

const searchQuery = ref('')
const statusFilter = ref<TaskStatus | 'all'>('all')
const selectedTask = ref<Task | null>(null)
const showCreateModal = ref(false)
const showEditModal = ref(false)
const editingTask = ref<Task | null>(null)
const submitting = ref(false)

// 创建任务表单
const createForm = ref({
  name: '',
  description: '',
  agentId: '',
  agentName: '',
  priority: 'normal' as TaskPriority,
  input: {} as Record<string, any>
})

// 选中的Agent的参数
const agentParameters = ref<Array<{
  name: string
  type: 'string' | 'number' | 'boolean' | 'json' | 'object'
  description?: string
  required?: boolean
  default?: any
  placeholder?: string
}>>([])

// 页面加载时获取数据
onMounted(async () => {
  try {
    await Promise.all([
      taskStore.fetchList(),
      taskStore.fetchStats(),
      agentStore.fetchList()
    ])
  } catch (e) {
    console.error('获取数据失败', e)
  }
})

const filteredTasks = computed(() => {
  let result = taskStore.tasks

  if (statusFilter.value !== 'all') {
    result = result.filter(t => t.status === statusFilter.value)
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase()
    result = result.filter(t =>
      t.name.toLowerCase().includes(query) ||
      t.description.toLowerCase().includes(query) ||
      t.agentName.toLowerCase().includes(query)
    )
  }

  return result
})

const getStatusConfig = (status: TaskStatus) => {
  const configs = {
    pending: { label: '等待中', color: '#ffaa00', icon: '⏳' },
    running: { label: '运行中', color: '#00d9ff', icon: '🔄' },
    completed: { label: '已完成', color: '#00e676', icon: '✅' },
    failed: { label: '失败', color: '#ff5252', icon: '❌' },
    cancelled: { label: '已取消', color: '#8b9bb4', icon: '🚫' }
  }
  return configs[status]
}

const getPriorityConfig = (priority: TaskPriority) => {
  const configs = {
    low: { label: '低', color: '#8b9bb4' },
    normal: { label: '普通', color: '#00d9ff' },
    high: { label: '高', color: '#ffaa00' },
    urgent: { label: '紧急', color: '#ff5252' }
  }
  return configs[priority]
}

const formatTime = (dateStr?: string) => {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const formatDuration = (start?: string, end?: string) => {
  if (!start) return '-'
  const startTime = new Date(start).getTime()
  const endTime = end ? new Date(end).getTime() : Date.now()
  const duration = endTime - startTime
  
  if (duration < 1000) return '< 1秒'
  if (duration < 60000) return `${Math.floor(duration / 1000)}秒`
  if (duration < 3600000) return `${Math.floor(duration / 60000)}分${Math.floor((duration % 60000) / 1000)}秒`
  return `${Math.floor(duration / 3600000)}时${Math.floor((duration % 3600000) / 60000)}分`
}

const viewTaskDetail = (task: Task) => {
  selectedTask.value = task
}

const closeDetail = () => {
  selectedTask.value = null
}

const handleStart = async (task: Task) => {
  console.log('启动任务:', task.id, task.name)
  try {
    const updated = await taskStore.startTask(task.id)
    console.log('任务启动成功:', updated)
    // 刷新任务列表
    await taskStore.fetchList()
    // 如果任务详情面板打开，刷新任务详情
    if (selectedTask.value?.id === task.id) {
      selectedTask.value = updated
    }
    // 刷新统计
    await taskStore.fetchStats()
  } catch (e: any) {
    console.error('启动任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '启动任务失败，请重试'
    showError(errorMsg, '启动任务失败')
  }
}

const handleStop = async (task: Task) => {
  const confirmed = await showConfirm('确定要停止这个任务吗？', {
    title: '停止任务',
    type: 'warning'
  })
  if (!confirmed) return
  
  try {
    const updated = await taskStore.cancelTask(task.id)
    // 如果任务详情面板打开，刷新任务详情
    if (selectedTask.value?.id === task.id) {
      selectedTask.value = updated
    }
    // 刷新统计
    await taskStore.fetchStats()
  } catch (e: any) {
    console.error('停止任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '停止任务失败，请重试'
    showError(errorMsg, '停止任务失败')
  }
}

const handleCancel = async (task: Task) => {
  const confirmed = await showConfirm('确定要取消这个任务吗？', {
    title: '取消任务',
    type: 'warning'
  })
  if (!confirmed) return
  
  try {
    const updated = await taskStore.cancelTask(task.id)
    // 如果任务详情面板打开，刷新任务详情
    if (selectedTask.value?.id === task.id) {
      selectedTask.value = updated
    }
    // 刷新统计
    await taskStore.fetchStats()
  } catch (e: any) {
    console.error('取消任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '取消任务失败，请重试'
    showError(errorMsg, '取消任务失败')
  }
}

const handleRetry = async (task: Task) => {
  try {
    const updated = await taskStore.retryTask(task.id)
    // 如果任务详情面板打开，刷新任务详情
    if (selectedTask.value?.id === task.id) {
      selectedTask.value = updated
    }
    // 刷新统计
    await taskStore.fetchStats()
  } catch (e: any) {
    console.error('重试任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '重试任务失败，请重试'
    showError(errorMsg, '重试任务失败')
  }
}

const handleDelete = async (task: Task) => {
  const confirmed = await showConfirm('确定要删除这个任务吗？', {
    title: '删除任务',
    type: 'danger',
    confirmText: '删除'
  })
  if (!confirmed) return
  
  try {
    await taskStore.deleteTask(task.id)
    if (selectedTask.value?.id === task.id) {
      selectedTask.value = null
    }
  } catch (e: any) {
    console.error('删除任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '删除任务失败，请重试'
    showError(errorMsg, '删除任务失败')
  }
}

const openCreateModal = () => {
  createForm.value = {
    name: '',
    description: '',
    agentId: '',
    agentName: '',
    priority: 'normal',
    input: {}
  }
  agentParameters.value = []
  showCreateModal.value = true
}

// 处理Agent选择变化
const handleAgentChange = async () => {
  const selectedAgent = agentStore.agents.find(a => a.id === createForm.value.agentId)
  if (selectedAgent) {
    createForm.value.agentName = selectedAgent.name
    // 获取Agent详情以获取参数配置
    try {
      console.log('🔍 获取Agent详情:', selectedAgent.id)
      const agentDetail = await agentStore.fetchById(selectedAgent.id)
      console.log('🔍 Agent详情:', agentDetail)
      console.log('🔍 Agent参数:', agentDetail?.parameters)
      
      if (agentDetail) {
        // 使用Agent级别的参数配置
        agentParameters.value = agentDetail.parameters || []
        console.log('🔍 设置 agentParameters.value:', agentParameters.value)
        
        // 初始化输入参数表单
        if (!createForm.value.input) {
          createForm.value.input = {}
        }
        
        agentParameters.value.forEach((param) => {
          const key = param.name
          if (!(key in createForm.value.input)) {
            // 处理默认值：如果是 null 或 undefined，根据类型设置合适的默认值
            if (param.default !== undefined && param.default !== null) {
              // 有默认值，使用默认值
              if (param.type === 'boolean') {
                createForm.value.input[key] = param.default
              } else if (param.type === 'number') {
                createForm.value.input[key] = Number(param.default)
              } else if (param.type === 'json' || param.type === 'object') {
                // JSON类型，如果是对象或数组，转换为字符串；否则直接使用
                createForm.value.input[key] = typeof param.default === 'string' 
                  ? param.default 
                  : JSON.stringify(param.default, null, 2)
              } else {
                // 字符串类型，转换为字符串（避免显示 "null"）
                createForm.value.input[key] = String(param.default)
              }
            } else {
              // 没有默认值或默认值为 null，根据类型设置空值
              if (param.type === 'boolean') {
                createForm.value.input[key] = null
              } else if (param.type === 'number') {
                createForm.value.input[key] = ''
              } else if (param.type === 'json' || param.type === 'object') {
                createForm.value.input[key] = ''
              } else {
                // 字符串类型，设置为空字符串
                createForm.value.input[key] = ''
              }
            }
          }
        })
        
        console.log('🔍 初始化后的 createForm.value.input:', createForm.value.input)
      } else {
        console.warn('⚠️ Agent详情为空')
        agentParameters.value = []
      }
    } catch (e) {
      console.error('❌ 获取Agent详情失败', e)
      agentParameters.value = []
    }
  } else {
    createForm.value.agentName = ''
    agentParameters.value = []
    createForm.value.input = {}
  }
}

const closeCreateModal = () => {
  showCreateModal.value = false
}

const handleCreate = async () => {
  // 基本验证
  if (!createForm.value.name || !createForm.value.name.trim()) {
    showError('请输入任务名称', '创建任务失败')
    return
  }
  
  if (!createForm.value.agentId) {
    showError('请选择关联的Agent', '创建任务失败')
    return
  }
  
  submitting.value = true
  try {
    // 处理输入参数：根据参数类型转换值
    const processedInput: Record<string, any> = {}
    agentParameters.value.forEach((param) => {
      const key = param.name
      const value = createForm.value.input[key]
      
      if (value === undefined || value === null || value === '') {
        // 如果参数是必填的，跳过（让后端验证）
        if (param.required) {
          processedInput[key] = value
        }
        return
      }
      
      // 根据类型转换值
      switch (param.type) {
        case 'number':
          processedInput[key] = Number(value)
          break
        case 'boolean':
          processedInput[key] = value === 'true' || value === true
          break
        case 'json':
        case 'object':
          try {
            processedInput[key] = typeof value === 'string' ? JSON.parse(value) : value
          } catch {
            processedInput[key] = value
          }
          break
        default:
          processedInput[key] = value
      }
    })
    
    await taskStore.createTask({
      name: createForm.value.name,
      description: createForm.value.description,
      agentId: createForm.value.agentId,
      agentName: createForm.value.agentName,
      priority: createForm.value.priority,
      input: processedInput
    })
    closeCreateModal()
  } catch (e: any) {
    console.error('创建任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '创建任务失败，请重试'
    showError(errorMsg, '创建任务失败')
  } finally {
    submitting.value = false
  }
}

const openEditModal = (task: Task) => {
  editingTask.value = task
  editForm.value = {
    name: task.name,
    description: task.description,
    priority: task.priority
  }
  showEditModal.value = true
}

const closeEditModal = () => {
  showEditModal.value = false
  editingTask.value = null
}

const handleEdit = async () => {
  if (!editingTask.value) return
  submitting.value = true
  try {
    const updated = await taskStore.updateTask(editingTask.value.id, {
      name: editForm.value.name,
      description: editForm.value.description,
      priority: editForm.value.priority
    })
    // 如果任务详情面板打开，刷新任务详情
    if (selectedTask.value?.id === updated.id) {
      selectedTask.value = updated
    }
    closeEditModal()
  } catch (e: any) {
    console.error('编辑任务失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '编辑任务失败，请重试'
    showError(errorMsg, '编辑任务失败')
  } finally {
    submitting.value = false
  }
}

const getLogLevelClass = (level: string) => {
  return `log-${level}`
}

// 导出单个任务
const handleExport = (task: Task) => {
  try {
    const exportData = {
      name: task.name,
      description: task.description,
      agentId: task.agentId,
      agentName: task.agentName,
      status: task.status,
      priority: task.priority,
      progress: task.progress,
      input: task.input,
      output: task.output,
      error: task.error,
      logs: task.logs,
      startedAt: task.startedAt,
      completedAt: task.completedAt,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt
    }
    const jsonStr = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${task.name.replace(/\s+/g, '_')}_task_${task.id.substring(0, 8)}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error: any) {
    console.error('导出失败:', error)
    showError('导出失败，请重试', '导出失败')
  }
}

// 批量导出
const handleExportAll = () => {
  try {
    const exportData = filteredTasks.value.map(task => ({
      name: task.name,
      description: task.description,
      agentId: task.agentId,
      agentName: task.agentName,
      status: task.status,
      priority: task.priority,
      progress: task.progress,
      input: task.input,
      output: task.output,
      error: task.error,
      logs: task.logs,
      startedAt: task.startedAt,
      completedAt: task.completedAt,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt
    }))
    const jsonStr = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `tasks_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error: any) {
    console.error('导出失败:', error)
    showError('导出失败，请重试', '导出失败')
  }
}

// 复制到剪贴板（带降级方案）
const copyToClipboard = async (text: string, label: string = '内容') => {
  try {
    // 优先使用现代 Clipboard API
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      showInfo(`${label}已复制到剪贴板`, '复制成功')
      return
    }
    
    // 降级方案：使用传统的 execCommand 方法
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    
    try {
      const successful = document.execCommand('copy')
      document.body.removeChild(textArea)
      
      if (successful) {
        showInfo(`${label}已复制到剪贴板`, '复制成功')
      } else {
        throw new Error('execCommand copy failed')
      }
    } catch (err) {
      document.body.removeChild(textArea)
      throw err
    }
  } catch (err) {
    console.error('复制失败:', err)
    // 如果所有方法都失败，尝试显示文本让用户手动复制
    showError(`复制失败，请手动复制以下内容：\n\n${text.substring(0, 200)}${text.length > 200 ? '...' : ''}`, '复制失败')
  }
}

// 复制输出结果
const copyOutput = () => {
  if (selectedTask.value?.output) {
    const outputText = JSON.stringify(selectedTask.value.output, null, 2)
    copyToClipboard(outputText, '输出结果')
  }
}

// 复制输入参数
const copyInput = () => {
  if (selectedTask.value?.input) {
    const inputText = JSON.stringify(selectedTask.value.input, null, 2)
    copyToClipboard(inputText, '输入参数')
  }
}
</script>

<template>
  <div class="task-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <p class="page-desc">查看和管理Agent执行的任务，监控运行状态</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="handleExportAll" :disabled="filteredTasks.length === 0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          导出全部
        </button>
        <button class="btn btn-primary" @click="openCreateModal">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          创建任务
        </button>
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon" style="background: rgba(0, 217, 255, 0.15); color: #00d9ff;">📊</div>
        <div class="stat-info">
          <div class="stat-value">{{ taskStore.stats.total }}</div>
          <div class="stat-label">总任务</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background: rgba(255, 170, 0, 0.15); color: #ffaa00;">⏳</div>
        <div class="stat-info">
          <div class="stat-value">{{ taskStore.stats.pending }}</div>
          <div class="stat-label">等待中</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background: rgba(0, 217, 255, 0.15); color: #00d9ff;">🔄</div>
        <div class="stat-info">
          <div class="stat-value">{{ taskStore.stats.running }}</div>
          <div class="stat-label">运行中</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background: rgba(0, 230, 118, 0.15); color: #00e676;">✅</div>
        <div class="stat-info">
          <div class="stat-value">{{ taskStore.stats.completed }}</div>
          <div class="stat-label">已完成</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background: rgba(255, 82, 82, 0.15); color: #ff5252;">❌</div>
        <div class="stat-info">
          <div class="stat-value">{{ taskStore.stats.failed }}</div>
          <div class="stat-label">失败</div>
        </div>
      </div>
    </div>

    <!-- 工具栏 -->
    <div class="toolbar">
      <div class="search-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
          <circle cx="11" cy="11" r="8"/>
          <path d="M21 21l-4.35-4.35"/>
        </svg>
        <input 
          v-model="searchQuery"
          type="text" 
          placeholder="搜索任务..." 
          class="search-input"
        />
      </div>
      <div class="status-filters">
        <button 
          class="filter-btn"
          :class="{ active: statusFilter === 'all' }"
          @click="statusFilter = 'all'"
        >
          全部
        </button>
        <button 
          class="filter-btn"
          :class="{ active: statusFilter === 'pending' }"
          @click="statusFilter = 'pending'"
        >
          ⏳ 等待中
        </button>
        <button 
          class="filter-btn"
          :class="{ active: statusFilter === 'running' }"
          @click="statusFilter = 'running'"
        >
          🔄 运行中
        </button>
        <button 
          class="filter-btn"
          :class="{ active: statusFilter === 'completed' }"
          @click="statusFilter = 'completed'"
        >
          ✅ 已完成
        </button>
        <button 
          class="filter-btn"
          :class="{ active: statusFilter === 'failed' }"
          @click="statusFilter = 'failed'"
        >
          ❌ 失败
        </button>
      </div>
    </div>

    <!-- 任务列表 -->
    <div class="task-container">
      <div class="task-list">
        <div 
          v-for="task in filteredTasks" 
          :key="task.id"
          class="task-card"
          :class="{ selected: selectedTask?.id === task.id }"
          @click="viewTaskDetail(task)"
        >
          <div class="task-header">
            <div class="task-status" :style="{ '--status-color': getStatusConfig(task.status).color }">
              <span class="status-icon">{{ getStatusConfig(task.status).icon }}</span>
              <span class="status-text">{{ getStatusConfig(task.status).label }}</span>
            </div>
            <div class="task-priority" :style="{ color: getPriorityConfig(task.priority).color }">
              {{ getPriorityConfig(task.priority).label }}
            </div>
          </div>

          <h3 class="task-name">{{ task.name }}</h3>
          <p class="task-desc">{{ task.description }}</p>

          <div class="task-agent">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
              <path d="M12 2a3 3 0 0 0-3 3v1a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
              <path d="M19 9a3 3 0 0 0-3 3v1a3 3 0 0 0 6 0v-1a3 3 0 0 0-3-3z"/>
              <path d="M5 9a3 3 0 0 0-3 3v1a3 3 0 0 0 6 0v-1a3 3 0 0 0-3-3z"/>
            </svg>
            {{ task.agentName }}
          </div>

          <!-- 进度条 -->
          <div class="progress-bar" v-if="task.status === 'running' || task.progress > 0">
            <div class="progress-track">
              <div 
                class="progress-fill" 
                :style="{ 
                  width: `${task.progress}%`,
                  background: getStatusConfig(task.status).color
                }"
              ></div>
            </div>
            <span class="progress-text">{{ task.progress }}%</span>
          </div>

          <div class="task-footer">
            <span class="task-time">{{ formatTime(task.createdAt) }}</span>
            <div class="task-actions" @click.stop>
              <button 
                class="action-btn export"
                @click="handleExport(task)"
                title="导出任务"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
              </button>
              <!-- 已取消的任务：编辑、启动、删除 -->
              <template v-if="task.status === 'cancelled'">
                <button 
                  class="action-btn edit"
                  @click="openEditModal(task)"
                  title="编辑任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </button>
                <button 
                  class="action-btn start"
                  @click.stop="handleStart(task)"
                  title="启动任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                  </svg>
                </button>
                <button 
                  class="action-btn delete"
                  @click="handleDelete(task)"
                  title="删除任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  </svg>
                </button>
              </template>
              <!-- 其他状态的任务 -->
              <template v-else>
              <button 
                v-if="task.status === 'pending' || task.status === 'cancelled'" 
                class="action-btn start"
                @click.stop="handleStart(task)"
                title="启动任务"
              >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                  </svg>
                </button>
                <button 
                  v-if="task.status === 'running'" 
                  class="action-btn stop"
                  @click="handleStop(task)"
                  title="停止任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <rect x="6" y="6" width="12" height="12" rx="2"/>
                  </svg>
                </button>
                <button 
                  v-if="task.status === 'pending'" 
                  class="action-btn cancel"
                  @click="handleCancel(task)"
                  title="取消任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="15" y1="9" x2="9" y2="15"/>
                    <line x1="9" y1="9" x2="15" y2="15"/>
                  </svg>
                </button>
                <button 
                  v-if="task.status === 'failed' || task.status === 'completed'" 
                  class="action-btn retry"
                  @click="handleRetry(task)"
                  title="重试任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <polyline points="23 4 23 10 17 10"/>
                    <polyline points="1 20 1 14 7 14"/>
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
                  </svg>
                </button>
                <button 
                  class="action-btn delete"
                  @click="handleDelete(task)"
                  title="删除任务"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  </svg>
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-if="filteredTasks.length === 0" class="empty-state">
          <div class="empty-icon">📭</div>
          <p>没有找到匹配的任务</p>
        </div>
      </div>

      <!-- 任务详情面板 -->
      <div class="task-detail" :class="{ active: selectedTask }">
        <template v-if="selectedTask">
          <div class="detail-header">
            <h3>任务详情</h3>
            <button class="close-btn" @click="closeDetail">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div class="detail-content">
            <div class="detail-section">
              <div class="detail-row">
                <span class="detail-label">任务名称</span>
                <span class="detail-value">{{ selectedTask.name }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">状态</span>
                <span 
                  class="status-badge" 
                  :style="{ 
                    background: `${getStatusConfig(selectedTask.status).color}20`,
                    color: getStatusConfig(selectedTask.status).color
                  }"
                >
                  {{ getStatusConfig(selectedTask.status).icon }} {{ getStatusConfig(selectedTask.status).label }}
                </span>
              </div>
              <div class="detail-row">
                <span class="detail-label">优先级</span>
                <span :style="{ color: getPriorityConfig(selectedTask.priority).color }">
                  {{ getPriorityConfig(selectedTask.priority).label }}
                </span>
              </div>
              <div class="detail-row">
                <span class="detail-label">关联Agent</span>
                <span class="detail-value">{{ selectedTask.agentName }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">执行时长</span>
                <span class="detail-value">{{ formatDuration(selectedTask.startedAt, selectedTask.completedAt) }}</span>
              </div>
            </div>

            <!-- 输入参数 -->
            <div class="detail-section" v-if="selectedTask.input && Object.keys(selectedTask.input).length">
              <div class="section-header">
                <h4 class="section-title">输入参数</h4>
                <button class="copy-btn" @click="copyInput" title="复制输入参数">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                  </svg>
                </button>
              </div>
              <pre class="json-view">{{ JSON.stringify(selectedTask.input, null, 2) }}</pre>
            </div>

            <!-- 输出结果 -->
            <div class="detail-section" v-if="selectedTask.output && Object.keys(selectedTask.output).length">
              <div class="section-header">
                <h4 class="section-title">输出结果</h4>
                <button class="copy-btn" @click="copyOutput" title="复制输出结果">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                  </svg>
                </button>
              </div>
              <pre class="json-view">{{ JSON.stringify(selectedTask.output, null, 2) }}</pre>
            </div>

            <!-- 错误信息 -->
            <div class="detail-section error-section" v-if="selectedTask.error">
              <h4 class="section-title">错误信息</h4>
              <div class="error-message">{{ selectedTask.error }}</div>
            </div>

            <!-- 执行日志 -->
            <div class="detail-section">
              <h4 class="section-title">执行日志</h4>
              <div class="log-list">
                <div 
                  v-for="log in selectedTask.logs" 
                  :key="log.id"
                  class="log-item"
                  :class="getLogLevelClass(log.level)"
                >
                  <span class="log-time">{{ formatTime(log.timestamp) }}</span>
                  <span class="log-level">{{ log.level.toUpperCase() }}</span>
                  <span class="log-message">{{ log.message }}</span>
                  <span class="log-node" v-if="log.nodeName">@ {{ log.nodeName }}</span>
                </div>
                <div v-if="selectedTask.logs.length === 0" class="empty-logs">
                  暂无日志
                </div>
              </div>
            </div>

            <!-- 操作按钮 -->
            <div class="detail-section">
              <h4 class="section-title">操作</h4>
              <div class="detail-actions">
                <!-- 已取消的任务：编辑、启动、删除 -->
                <template v-if="selectedTask.status === 'cancelled'">
                  <button 
                    class="btn btn-primary"
                    @click="openEditModal(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                    编辑任务
                  </button>
                  <button 
                    class="btn btn-primary"
                    @click.stop="handleStart(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <polygon points="5 3 19 12 5 21 5 3"/>
                    </svg>
                    启动任务
                  </button>
                  <button 
                    class="btn btn-danger"
                    @click="handleDelete(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <polyline points="3 6 5 6 21 6"/>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                    删除任务
                  </button>
                </template>
                <!-- 其他状态的任务 -->
                <template v-else>
                  <button 
                    v-if="selectedTask.status === 'pending' || selectedTask.status === 'cancelled'" 
                    class="btn btn-primary"
                    @click.stop="handleStart(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <polygon points="5 3 19 12 5 21 5 3"/>
                    </svg>
                    启动任务
                  </button>
                  <button 
                    v-if="selectedTask.status === 'running'" 
                    class="btn btn-secondary"
                    @click="handleStop(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <rect x="6" y="6" width="12" height="12" rx="2"/>
                    </svg>
                    停止任务
                  </button>
                  <button 
                    v-if="selectedTask.status === 'failed' || selectedTask.status === 'completed'" 
                    class="btn btn-secondary"
                    @click="handleRetry(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <polyline points="23 4 23 10 17 10"/>
                      <polyline points="1 20 1 14 7 14"/>
                      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
                    </svg>
                    重试任务
                  </button>
                  <button 
                    v-if="selectedTask.status === 'pending'" 
                    class="btn btn-secondary"
                    @click="handleCancel(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="15" y1="9" x2="9" y2="15"/>
                      <line x1="9" y1="9" x2="15" y2="15"/>
                    </svg>
                    取消任务
                  </button>
                  <button 
                    class="btn btn-danger"
                    @click="handleDelete(selectedTask)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                      <polyline points="3 6 5 6 21 6"/>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                    删除任务
                  </button>
                </template>
              </div>
            </div>
          </div>
        </template>

        <div v-else class="empty-detail">
          <div class="empty-icon">👆</div>
          <p>点击任务查看详情</p>
        </div>
      </div>
    </div>

    <!-- 创建任务模态框 -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="showCreateModal" class="modal-overlay" @click.self="closeCreateModal">
          <div class="modal">
            <div class="modal-header">
              <h3>创建新任务</h3>
              <button class="close-btn" @click="closeCreateModal">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            
            <form class="modal-body" @submit.prevent="handleCreate">
              <div class="form-group">
                <label class="label">任务名称</label>
                <input 
                  v-model="createForm.name" 
                  type="text" 
                  class="input" 
                  placeholder="输入任务名称" 
                  required 
                />
              </div>
              
              <div class="form-group">
                <label class="label">任务描述</label>
                <textarea 
                  v-model="createForm.description" 
                  class="input textarea" 
                  placeholder="描述任务内容..."
                  rows="3"
                ></textarea>
              </div>

              <div class="form-group">
                <label class="label">关联Agent</label>
                <select 
                  v-model="createForm.agentId" 
                  class="input" 
                  @change="handleAgentChange"
                >
                  <option value="">请选择Agent</option>
                  <option 
                    v-for="agent in agentStore.agents" 
                    :key="agent.id" 
                    :value="agent.id"
                  >
                    {{ agent.name }}
                  </option>
                </select>
              </div>

              <div class="form-group">
                <label class="label">优先级</label>
                <select v-model="createForm.priority" class="input">
                  <option value="low">低</option>
                  <option value="normal">普通</option>
                  <option value="high">高</option>
                  <option value="urgent">紧急</option>
                </select>
              </div>

              <!-- Agent参数输入 -->
              <div v-if="agentParameters.length > 0" class="form-group">
                <label class="label">Agent参数</label>
                <div class="input-params-container">
                  <div 
                    v-for="param in agentParameters" 
                    :key="param.name"
                    class="input-param-item"
                  >
                    <label class="param-label">
                      {{ param.name }}
                      <span class="param-type">({{ param.type }})</span>
                      <span v-if="param.required" class="param-required">*</span>
                    </label>
                    <p v-if="param.description" class="param-description">{{ param.description }}</p>
                    <input
                      v-if="param.type === 'string' || param.type === 'text'"
                      v-model="createForm.input[param.name]"
                      type="text"
                      class="input param-input"
                      :placeholder="param.placeholder || `请输入${param.name}`"
                      :required="param.required"
                    />
                    <input
                      v-else-if="param.type === 'number'"
                      v-model.number="createForm.input[param.name]"
                      type="number"
                      class="input param-input"
                      :placeholder="param.placeholder || `请输入${param.name}`"
                      :required="param.required"
                    />
                    <select
                      v-else-if="param.type === 'boolean'"
                      v-model="createForm.input[param.name]"
                      class="input param-input"
                      :required="param.required"
                    >
                      <option :value="null">请选择</option>
                      <option :value="true">是</option>
                      <option :value="false">否</option>
                    </select>
                    <textarea
                      v-else-if="param.type === 'json' || param.type === 'object'"
                      v-model="createForm.input[param.name]"
                      class="input param-input textarea"
                      :placeholder="param.placeholder || `请输入JSON格式的${param.name}`"
                      :required="param.required"
                      rows="3"
                    ></textarea>
                    <input
                      v-else
                      v-model="createForm.input[param.name]"
                      type="text"
                      class="input param-input"
                      :placeholder="param.placeholder || `请输入${param.name}`"
                      :required="param.required"
                    />
                  </div>
                </div>
              </div>
              
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" @click="closeCreateModal">取消</button>
                <button type="submit" class="btn btn-primary" :disabled="submitting">
                  {{ submitting ? '创建中...' : '创建任务' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- 编辑任务模态框 -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="showEditModal" class="modal-overlay" @click.self="closeEditModal">
          <div class="modal">
            <div class="modal-header">
              <h3>编辑任务</h3>
              <button class="close-btn" @click="closeEditModal">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            
            <form class="modal-body" @submit.prevent="handleEdit">
              <div class="form-group">
                <label class="label">任务名称</label>
                <input 
                  v-model="editForm.name" 
                  type="text" 
                  class="input" 
                  placeholder="输入任务名称" 
                  required 
                />
              </div>
              
              <div class="form-group">
                <label class="label">任务描述</label>
                <textarea 
                  v-model="editForm.description" 
                  class="input textarea" 
                  placeholder="描述任务内容..."
                  rows="3"
                ></textarea>
              </div>

              <div class="form-group">
                <label class="label">优先级</label>
                <select v-model="editForm.priority" class="input">
                  <option value="low">低</option>
                  <option value="normal">普通</option>
                  <option value="high">高</option>
                  <option value="urgent">紧急</option>
                </select>
              </div>
              
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" @click="closeEditModal">取消</button>
                <button type="submit" class="btn btn-primary" :disabled="submitting">
                  {{ submitting ? '保存中...' : '保存修改' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.task-page {
  max-width: 1600px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.page-desc {
  color: var(--text-secondary);
  font-size: 14px;
}

/* 统计卡片 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  font-family: var(--font-mono);
}

.stat-label {
  font-size: 13px;
  color: var(--text-muted);
}

/* 工具栏 */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  flex: 1;
  max-width: 400px;
}

.search-box svg {
  color: var(--text-muted);
}

.search-input {
  flex: 1;
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
}

.status-filters {
  display: flex;
  gap: 8px;
}

.filter-btn {
  padding: 8px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.filter-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.filter-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--bg-deep);
}

/* 任务容器 */
.task-container {
  display: flex;
  gap: 24px;
  min-height: 500px;
}

.task-list {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
  align-content: start;
}

/* 任务卡片 */
.task-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 20px;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.task-card:hover {
  border-color: var(--color-primary);
  transform: translateY(-2px);
}

.task-card.selected {
  border-color: var(--color-primary);
  box-shadow: var(--shadow-glow);
}

.task-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.task-status {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: color-mix(in srgb, var(--status-color) 15%, transparent);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--status-color);
}

.task-priority {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}

.task-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.task-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 12px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.task-agent {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.progress-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.progress-track {
  flex: 1;
  height: 6px;
  background: var(--bg-elevated);
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 12px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  min-width: 40px;
  text-align: right;
}

.task-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.task-time {
  font-size: 12px;
  color: var(--text-muted);
}

.task-actions {
  display: flex;
  gap: 6px;
}

.action-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  font-size: 12px;
  transition: all var(--transition-fast);
}

.action-btn:hover {
  background: var(--bg-hover);
}

.action-btn.start:hover { color: var(--color-success); }
.action-btn.stop:hover { color: var(--color-warning); }
.action-btn.cancel:hover { color: var(--color-warning); }
.action-btn.retry:hover { color: var(--color-primary); }
.action-btn.edit:hover { color: var(--color-primary); }
.action-btn.export:hover { color: var(--color-primary); }
.action-btn.delete:hover { color: var(--color-error); }

.detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-actions .btn {
  flex: 1;
  min-width: 100px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 16px;
  font-size: 13px;
}

.detail-actions .btn svg {
  width: 16px;
  height: 16px;
}

/* 任务详情面板 */
.task-detail {
  width: 400px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  transition: all var(--transition-normal);
  flex-shrink: 0;
}

.task-detail:not(.active) {
  width: 200px;
}

.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
}

.detail-header h3 {
  font-size: 16px;
  font-weight: 600;
}

.close-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.close-btn:hover {
  background: var(--bg-hover);
  color: var(--color-error);
}

.detail-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.detail-section {
  margin-bottom: 24px;
}

.detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-color);
}

.detail-label {
  font-size: 13px;
  color: var(--text-muted);
}

.detail-value {
  font-size: 13px;
  color: var(--text-primary);
}

.status-badge {
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0;
}

.copy-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.copy-btn:hover {
  background: var(--bg-hover);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.copy-btn:active {
  transform: scale(0.95);
}

.json-view {
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--text-secondary);
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

.error-section .error-message {
  padding: 12px;
  background: rgba(255, 82, 82, 0.1);
  border: 1px solid rgba(255, 82, 82, 0.3);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--color-error);
}

.log-list {
  max-height: 300px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px;
  font-size: 11px;
  font-family: var(--font-mono);
  border-bottom: 1px solid var(--border-color);
}

.log-time {
  color: var(--text-muted);
  flex-shrink: 0;
}

.log-level {
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 600;
  flex-shrink: 0;
}

.log-info .log-level {
  background: rgba(0, 217, 255, 0.15);
  color: var(--color-primary);
}

.log-warning .log-level {
  background: rgba(255, 170, 0, 0.15);
  color: var(--color-warning);
}

.log-error .log-level {
  background: rgba(255, 82, 82, 0.15);
  color: var(--color-error);
}

.log-debug .log-level {
  background: rgba(139, 155, 180, 0.15);
  color: var(--text-muted);
}

.log-message {
  flex: 1;
  color: var(--text-secondary);
}

.log-node {
  color: var(--text-muted);
  flex-shrink: 0;
}

.empty-logs {
  padding: 20px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

.empty-detail {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 36px;
  margin-bottom: 12px;
}

.empty-detail p {
  font-size: 13px;
}

.empty-state {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  background: var(--bg-card);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-lg);
}

.empty-state .empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-state p {
  color: var(--text-secondary);
}

/* 模态框 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal {
  width: 100%;
  max-width: 480px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-color);
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 600;
}

.modal-body {
  padding: 24px;
}

.form-group {
  margin-bottom: 16px;
}

.textarea {
  resize: vertical;
  min-height: 80px;
}

.input select,
select.input {
  cursor: pointer;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b9bb4' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 36px;
}

.input select:focus,
select.input:focus {
  outline: none;
}

.input select option,
select.input option {
  background: var(--bg-card);
  color: var(--text-primary);
  padding: 8px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);
}

.modal-enter-active,
.modal-leave-active {
  transition: all 0.3s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(3, 1fr);
  }
  
  .task-detail {
    display: none;
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  
  .search-box {
    max-width: none;
  }
  
  .status-filters {
    flex-wrap: wrap;
  }
}

/* 输入参数样式 */
.input-params-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-height: 400px;
  overflow-y: auto;
  padding: 12px;
  background: var(--bg-elevated, #1a2332);
  border-radius: var(--radius-sm, 6px);
  border: 1px solid var(--border-color, #2a3441);
}

.input-param-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-color, #2a3441);
}

.input-param-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.param-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #ffffff);
  display: flex;
  align-items: center;
  gap: 6px;
}

.param-type {
  font-size: 11px;
  color: var(--text-muted, #6b7280);
  font-weight: normal;
}

.param-required {
  color: var(--color-error, #ff5252);
  font-weight: bold;
}

.param-description {
  font-size: 12px;
  color: var(--text-muted, #6b7280);
  margin: 0;
  margin-top: -4px;
}

.param-input {
  width: 100%;
  padding: 8px 12px;
  background: var(--bg-dark, #0e1419);
  border: 1px solid var(--border-color, #2a3441);
  border-radius: var(--radius-sm, 4px);
  color: var(--text-primary, #ffffff);
  font-size: 13px;
}

.param-input:focus {
  outline: none;
  border-color: var(--color-primary, #00d9ff);
}

.param-input.textarea {
  resize: vertical;
  min-height: 60px;
  font-family: var(--font-mono, 'Courier New', monospace);
}
</style>


