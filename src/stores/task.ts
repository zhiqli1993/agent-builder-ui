import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Task, TaskStatus, TaskPriority, TaskStats } from '@/types/task'
import { taskApi } from '@/api/task'

export const useTaskStore = defineStore('task', () => {
  // 状态
  const tasks = ref<Task[]>([])
  const stats = ref<TaskStats>({
    total: 0,
    pending: 0,
    running: 0,
    completed: 0,
    failed: 0
  })
  const loading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const pendingTasks = computed(() => tasks.value.filter(t => t.status === 'pending'))
  const runningTasks = computed(() => tasks.value.filter(t => t.status === 'running'))
  const completedTasks = computed(() => tasks.value.filter(t => t.status === 'completed'))
  const failedTasks = computed(() => tasks.value.filter(t => t.status === 'failed'))

  // 获取任务列表
  const fetchList = async () => {
    loading.value = true
    error.value = null
    try {
      tasks.value = await taskApi.getList()
      return tasks.value
    } catch (e: any) {
      error.value = e.message || '获取任务列表失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 获取统计数据
  const fetchStats = async () => {
    try {
      stats.value = await taskApi.getStats()
      return stats.value
    } catch (e: any) {
      throw e
    }
  }

  // 获取单个任务
  const fetchById = async (id: string) => {
    loading.value = true
    error.value = null
    try {
      const task = await taskApi.getById(id)
      const index = tasks.value.findIndex(t => t.id === id)
      if (index !== -1) {
        tasks.value[index] = task
      }
      return task
    } catch (e: any) {
      error.value = e.message || '获取任务详情失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 创建任务
  const createTask = async (data: {
    name: string
    description: string
    agentId: string
    agentName?: string
    priority?: TaskPriority
    input?: Record<string, any>
  }) => {
    loading.value = true
    error.value = null
    try {
      const newTask = await taskApi.create({
        name: data.name,
        description: data.description,
        agentId: data.agentId,
        agentName: data.agentName || '',
        priority: data.priority,
        input: data.input
      })
      tasks.value.unshift(newTask)
      // 更新统计
      stats.value.total++
      stats.value.pending++
      return newTask
    } catch (e: any) {
      error.value = e.message || '创建任务失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 更新任务
  const updateTask = async (id: string, updates: Partial<Task>) => {
    loading.value = true
    error.value = null
    try {
      const updated = await taskApi.update(id, updates)
      const index = tasks.value.findIndex(t => t.id === id)
      if (index !== -1) {
        tasks.value[index] = updated
      }
      return updated
    } catch (e: any) {
      error.value = e.message || '更新任务失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 删除任务
  const deleteTask = async (id: string) => {
    loading.value = true
    error.value = null
    try {
      const task = tasks.value.find(t => t.id === id)
      await taskApi.delete(id)
      const index = tasks.value.findIndex(t => t.id === id)
      if (index !== -1) {
        tasks.value.splice(index, 1)
        // 更新统计
        stats.value.total--
        if (task?.status === 'pending') stats.value.pending--
        if (task?.status === 'running') stats.value.running--
        if (task?.status === 'completed') stats.value.completed--
        if (task?.status === 'failed') stats.value.failed--
      }
    } catch (e: any) {
      error.value = e.message || '删除任务失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  const getTaskById = (id: string) => {
    return tasks.value.find(t => t.id === id)
  }

  // 启动任务
  const startTask = async (id: string) => {
    try {
      const updated = await taskApi.start(id)
      const index = tasks.value.findIndex(t => t.id === id)
      if (index !== -1) {
        const oldStatus = tasks.value[index].status
        tasks.value[index] = updated
        // 更新统计
        if (oldStatus === 'pending') stats.value.pending--
        if (oldStatus === 'cancelled') {
          // 已取消的任务重新启动，不需要减少cancelled计数（因为统计中没有cancelled）
        }
        stats.value.running++
      }
      return updated
    } catch (e: any) {
      throw e
    }
  }

  // 取消任务
  const cancelTask = async (id: string) => {
    try {
      const updated = await taskApi.cancel(id)
      const index = tasks.value.findIndex(t => t.id === id)
      if (index !== -1) {
        const oldStatus = tasks.value[index].status
        tasks.value[index] = updated
        // 更新统计
        if (oldStatus === 'running') stats.value.running--
        if (oldStatus === 'pending') stats.value.pending--
      }
      return updated
    } catch (e: any) {
      throw e
    }
  }

  // 重试任务
  const retryTask = async (id: string) => {
    try {
      const updated = await taskApi.retry(id)
      const index = tasks.value.findIndex(t => t.id === id)
      if (index !== -1) {
        const oldStatus = tasks.value[index].status
        tasks.value[index] = updated
        // 更新统计
        if (oldStatus === 'failed') stats.value.failed--
        stats.value.pending++
      }
      return updated
    } catch (e: any) {
      throw e
    }
  }

  // 获取任务日志
  const fetchLogs = async (id: string) => {
    try {
      const logs = await taskApi.getLogs(id)
      return logs
    } catch (e: any) {
      throw e
    }
  }

  return {
    tasks,
    stats,
    pendingTasks,
    runningTasks,
    completedTasks,
    failedTasks,
    loading,
    error,
    fetchList,
    fetchStats,
    fetchById,
    createTask,
    updateTask,
    deleteTask,
    getTaskById,
    startTask,
    cancelTask,
    retryTask,
    fetchLogs
  }
})
