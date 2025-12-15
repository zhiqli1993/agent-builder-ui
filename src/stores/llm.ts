import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { LLMConfig, LLMProvider } from '@/types'
import { llmApi } from '@/api/llm'

export const useLLMStore = defineStore('llm', () => {
  // 状态
  const llmConfigs = ref<LLMConfig[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  // 提供商列表（初始化默认值，后续从API获取）
  const providers = ref<LLMProvider[]>([
    { id: 'openai', name: 'OpenAI', models: ['gpt-4-turbo-preview', 'gpt-4', 'gpt-3.5-turbo'], icon: '🤖' },
    { id: 'anthropic', name: 'Anthropic', models: ['claude-3-opus-20240229', 'claude-3-sonnet-20240229'], icon: '🧠' },
    { id: 'azure', name: 'Azure OpenAI', models: ['gpt-4', 'gpt-35-turbo'], icon: '☁️' },
    { id: 'ollama', name: 'Ollama', models: ['qwen2.5-coder:32b', 'qwen2.5-coder:14b', 'qwen2.5-coder:7b', 'llama3.1:70b', 'llama3.1:8b', 'mistral:7b'], icon: '🦙' },
    { id: 'local', name: '本地模型', models: ['llama-2-70b', 'mistral-7b', 'qwen-72b'], icon: '💻' },
    { id: 'custom', name: '自定义', models: [], icon: '⚙️' }
  ])

  // 计算属性
  const llmCount = computed(() => llmConfigs.value.length)

  // 获取列表
  const fetchList = async () => {
    loading.value = true
    error.value = null
    try {
      llmConfigs.value = await llmApi.getList()
      return llmConfigs.value
    } catch (e: any) {
      error.value = e.message || '获取LLM列表失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 获取提供商列表
  const fetchProviders = async () => {
    try {
      const apiProviders = await llmApi.getProviders()
      if (apiProviders && apiProviders.length > 0) {
        providers.value = apiProviders
      }
      // 如果API返回空或失败，使用默认值（已在初始化时设置）
    } catch (e) {
      console.warn('获取提供商列表失败，使用默认列表', e)
      // API失败时继续使用默认的提供商列表
    }
  }

  // 添加LLM
  const addLLM = async (config: Omit<LLMConfig, 'id' | 'createdAt' | 'updatedAt'>) => {
    loading.value = true
    error.value = null
    try {
      const newConfig = await llmApi.create(config)
      llmConfigs.value.push(newConfig)
      return newConfig
    } catch (e: any) {
      error.value = e.message || '创建LLM配置失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 更新LLM
  const updateLLM = async (id: string, config: Partial<LLMConfig>) => {
    loading.value = true
    error.value = null
    try {
      const updated = await llmApi.update(id, config)
      const index = llmConfigs.value.findIndex(c => c.id === id)
      if (index !== -1) {
        llmConfigs.value[index] = updated
      }
      return updated
    } catch (e: any) {
      error.value = e.message || '更新LLM配置失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 删除LLM
  const deleteLLM = async (id: string) => {
    loading.value = true
    error.value = null
    try {
      await llmApi.delete(id)
      const index = llmConfigs.value.findIndex(c => c.id === id)
      if (index !== -1) {
        llmConfigs.value.splice(index, 1)
      }
    } catch (e: any) {
      error.value = e.message || '删除LLM配置失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  const getLLMById = (id: string) => {
    return llmConfigs.value.find(c => c.id === id)
  }

  const getProviderModels = (providerId: string) => {
    return providers.value.find(p => p.id === providerId)?.models || []
  }

  return {
    llmConfigs,
    providers,
    llmCount,
    loading,
    error,
    fetchList,
    fetchProviders,
    addLLM,
    updateLLM,
    deleteLLM,
    getLLMById,
    getProviderModels
  }
})
