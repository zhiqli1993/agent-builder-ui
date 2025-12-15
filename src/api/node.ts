import { request } from './index'
import type { NodeConfig, NodeType } from '@/types'

// 节点类型信息
export interface NodeTypeInfo {
  type: NodeType
  name: string
  icon: string
  color: string
  description: string
}

// Node API服务
export const nodeApi = {
  // 获取Node配置列表
  getList() {
    return request.get<NodeConfig[]>('/api/nodes/configs')
  },

  // 获取单个Node配置
  getById(id: string) {
    return request.get<NodeConfig>(`/api/nodes/configs/${id}`)
  },

  // 按类型获取Node配置
  getByType(type: NodeType) {
    return request.get<NodeConfig[]>(`/api/nodes/configs/type/${type}`)
  },

  // 创建Node配置
  create(data: Omit<NodeConfig, 'id' | 'createdAt' | 'updatedAt'>) {
    return request.post<NodeConfig>('/api/nodes/configs', data)
  },

  // 更新Node配置
  update(id: string, data: Partial<NodeConfig>) {
    return request.put<NodeConfig>(`/api/nodes/configs/${id}`, data)
  },

  // 删除Node配置
  delete(id: string) {
    return request.delete<{ message: string }>(`/api/nodes/configs/${id}`)
  },

  // 获取所有节点类型
  getTypes() {
    return request.get<NodeTypeInfo[]>('/api/nodes/types')
  },

  // 获取节点类型信息
  getTypeInfo(type: NodeType) {
    return request.get<NodeTypeInfo>(`/api/nodes/types/${type}`)
  }
}

export default nodeApi
