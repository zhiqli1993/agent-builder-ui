import { request } from './index'
import type { AgentConfig, AgentNode, AgentEdge } from '@/types'

// 创建节点请求
export interface AgentNodeCreate {
  nodeConfigId: string
  type: string
  label: string
  position: { x: number; y: number }
  data: Record<string, any>
}

// 参数映射
export interface ParameterMapping {
  sourceField: string  // 源节点输出字段
  targetField: string  // 目标节点输入字段
}

// 创建边请求
export interface AgentEdgeCreate {
  source: string
  sourceHandle?: string
  target: string
  targetHandle?: string
  animated?: boolean
  mappings?: ParameterMapping[]  // 参数映射配置
}

// Agent API服务
export const agentApi = {
  // 获取Agent列表
  getList() {
    return request.get<AgentConfig[]>('/api/agents')
  },

  // 获取激活的Agent
  getActive() {
    return request.get<AgentConfig[]>('/api/agents/active')
  },

  // 获取草稿Agent
  getDraft() {
    return request.get<AgentConfig[]>('/api/agents/draft')
  },

  // 获取单个Agent
  getById(id: string) {
    return request.get<AgentConfig>(`/api/agents/${id}`)
  },

  // 创建Agent
  create(data: { name: string; description: string }) {
    return request.post<AgentConfig>('/api/agents', data)
  },

  // 更新Agent
  update(id: string, data: Partial<AgentConfig>) {
    return request.put<AgentConfig>(`/api/agents/${id}`, data)
  },

  // 删除Agent
  delete(id: string) {
    return request.delete<{ message: string }>(`/api/agents/${id}`)
  },

  // 添加节点
  addNode(agentId: string, data: AgentNodeCreate) {
    return request.post<AgentNode>(`/api/agents/${agentId}/nodes`, data)
  },

  // 更新节点
  updateNode(agentId: string, nodeId: string, data: Partial<AgentNode>) {
    return request.put<AgentNode>(`/api/agents/${agentId}/nodes/${nodeId}`, data)
  },

  // 删除节点
  deleteNode(agentId: string, nodeId: string) {
    return request.delete<{ message: string }>(`/api/agents/${agentId}/nodes/${nodeId}`)
  },

  // 添加边
  addEdge(agentId: string, data: AgentEdgeCreate) {
    return request.post<AgentEdge>(`/api/agents/${agentId}/edges`, data)
  },

  // 删除边
  deleteEdge(agentId: string, edgeId: string) {
    return request.delete<{ message: string }>(`/api/agents/${agentId}/edges/${edgeId}`)
  }
}

export default agentApi
