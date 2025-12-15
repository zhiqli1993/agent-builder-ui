import { request } from './index'
import type { LLMConfig } from '@/types'

// LLM提供商类型
export interface LLMProvider {
  id: string
  name: string
  models: string[]
  icon: string
}

// LLM API服务
export const llmApi = {
  // 获取LLM配置列表
  getList() {
    return request.get<LLMConfig[]>('/api/llm/configs')
  },

  // 获取单个LLM配置
  getById(id: string) {
    return request.get<LLMConfig>(`/api/llm/configs/${id}`)
  },

  // 创建LLM配置
  create(data: Omit<LLMConfig, 'id' | 'createdAt' | 'updatedAt'>) {
    return request.post<LLMConfig>('/api/llm/configs', data)
  },

  // 更新LLM配置
  update(id: string, data: Partial<LLMConfig>) {
    return request.put<LLMConfig>(`/api/llm/configs/${id}`, data)
  },

  // 删除LLM配置
  delete(id: string) {
    return request.delete<{ message: string }>(`/api/llm/configs/${id}`)
  },

  // 获取所有提供商
  getProviders() {
    return request.get<LLMProvider[]>('/api/llm/providers')
  },

  // 获取提供商的模型列表
  getProviderModels(providerId: string) {
    return request.get<string[]>(`/api/llm/providers/${providerId}/models`)
  }
}

export default llmApi
