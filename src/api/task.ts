import { request } from './index'
import type { Task, TaskStatus, TaskStats, TaskLog } from '@/types/task'

// 创建任务请求
export interface TaskCreate {
  name: string
  description: string
  agentId: string
  agentName: string
  priority?: 'low' | 'normal' | 'high' | 'urgent'
  input?: Record<string, any>
}

// 更新任务请求
export interface TaskUpdate {
  name?: string
  description?: string
  status?: TaskStatus
  priority?: 'low' | 'normal' | 'high' | 'urgent'
  progress?: number
  output?: Record<string, any>
  error?: string
}

// 添加日志请求
export interface TaskLogCreate {
  level: 'info' | 'warning' | 'error' | 'debug'
  message: string
  nodeId?: string
  nodeName?: string
}

// Task API服务
export const taskApi = {
  // 获取任务列表
  getList() {
    return request.get<Task[]>('/api/tasks')
  },

  // 获取任务统计
  getStats() {
    return request.get<TaskStats>('/api/tasks/stats')
  },

  // 按状态获取任务
  getByStatus(status: TaskStatus) {
    return request.get<Task[]>(`/api/tasks/status/${status}`)
  },

  // 获取单个任务
  getById(id: string) {
    return request.get<Task>(`/api/tasks/${id}`)
  },

  // 创建任务
  create(data: TaskCreate) {
    return request.post<Task>('/api/tasks', data)
  },

  // 更新任务
  update(id: string, data: TaskUpdate) {
    return request.put<Task>(`/api/tasks/${id}`, data)
  },

  // 删除任务
  delete(id: string) {
    return request.delete<{ message: string }>(`/api/tasks/${id}`)
  },

  // 启动任务
  start(id: string) {
    return request.post<Task>(`/api/tasks/${id}/start`)
  },

  // 取消/停止任务
  cancel(id: string) {
    return request.post<Task>(`/api/tasks/${id}/cancel`)
  },

  // 停止任务（运行中的任务）
  stop(id: string) {
    return request.post<Task>(`/api/tasks/${id}/cancel`)
  },

  // 重试任务
  retry(id: string) {
    return request.post<Task>(`/api/tasks/${id}/retry`)
  },

  // 获取任务日志
  getLogs(id: string) {
    return request.get<TaskLog[]>(`/api/tasks/${id}/logs`)
  },

  // 添加任务日志
  addLog(id: string, data: TaskLogCreate) {
    return request.post<TaskLog>(`/api/tasks/${id}/logs`, data)
  }
}

export default taskApi
