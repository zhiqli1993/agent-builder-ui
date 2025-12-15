// 任务相关类型
export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent'

export interface Task {
  id: string
  name: string
  description: string
  agentId: string
  agentName: string
  status: TaskStatus
  priority: TaskPriority
  progress: number // 0-100
  input?: Record<string, any>
  output?: Record<string, any>
  error?: string
  logs: TaskLog[]
  startedAt?: string
  completedAt?: string
  createdAt: string
  updatedAt: string
}

export interface TaskLog {
  id: string
  timestamp: string
  level: 'info' | 'warning' | 'error' | 'debug'
  message: string
  nodeId?: string
  nodeName?: string
}

export interface TaskStats {
  total: number
  pending: number
  running: number
  completed: number
  failed: number
}


