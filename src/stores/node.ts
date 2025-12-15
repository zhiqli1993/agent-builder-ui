import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { NodeConfig, NodeType } from '@/types'
import { nodeApi, type NodeTypeInfo } from '@/api/node'

export const useNodeStore = defineStore('node', () => {
  // 节点类型配置（初始化默认值，后续从API获取）
  const nodeTypes = ref<NodeTypeInfo[]>([
    { type: 'input', name: '输入', icon: '📥', color: '#00d9ff', description: '接收外部输入数据' },
    { type: 'output', name: '输出', icon: '📤', color: '#00e676', description: '输出处理结果' },
    { type: 'llm', name: 'LLM', icon: '🧠', color: '#ff3d71', description: '调用大语言模型' },
    { type: 'prompt', name: '提示词', icon: '📝', color: '#ffaa00', description: '构建提示词模板' },
    { type: 'condition', name: '条件', icon: '🔀', color: '#9c27b0', description: '条件分支判断' },
    { type: 'loop', name: '循环', icon: '🔄', color: '#2196f3', description: '循环执行节点' },
    { type: 'tool', name: '工具', icon: '🔧', color: '#ff5722', description: '调用外部工具或API' },
    { type: 'memory', name: '记忆', icon: '💾', color: '#607d8b', description: '存储和检索上下文' },
    { type: 'retriever', name: '检索', icon: '🔍', color: '#795548', description: '从知识库检索信息' },
    { type: 'custom', name: '自定义', icon: '⚡', color: '#e91e63', description: '自定义代码节点' }
  ])

  // 状态
  const nodeConfigs = ref<NodeConfig[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const nodeCount = computed(() => nodeConfigs.value.length)

  const getNodesByType = (type: NodeType) => {
    return nodeConfigs.value.filter(n => n.type === type)
  }

  // 获取列表
  const fetchList = async () => {
    loading.value = true
    error.value = null
    try {
      nodeConfigs.value = await nodeApi.getList()
      return nodeConfigs.value
    } catch (e: any) {
      error.value = e.message || '获取Node列表失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 获取节点类型列表
  const fetchTypes = async () => {
    try {
      nodeTypes.value = await nodeApi.getTypes()
    } catch (e) {
      console.error('获取节点类型失败', e)
    }
  }

  // 添加Node
  const addNode = async (config: Omit<NodeConfig, 'id' | 'createdAt' | 'updatedAt'>) => {
    loading.value = true
    error.value = null
    try {
      const typeConfig = nodeTypes.value.find(t => t.type === config.type)
      const fullConfig = {
        ...config,
        icon: config.icon || typeConfig?.icon,
        color: config.color || typeConfig?.color
      }
      const newConfig = await nodeApi.create(fullConfig)
      nodeConfigs.value.push(newConfig)
      return newConfig
    } catch (e: any) {
      error.value = e.message || '创建Node失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 更新Node
  const updateNode = async (id: string, config: Partial<NodeConfig>) => {
    loading.value = true
    error.value = null
    try {
      const updated = await nodeApi.update(id, config)
      const index = nodeConfigs.value.findIndex(n => n.id === id)
      if (index !== -1) {
        nodeConfigs.value[index] = updated
      }
      return updated
    } catch (e: any) {
      error.value = e.message || '更新Node失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 删除Node
  const deleteNode = async (id: string) => {
    loading.value = true
    error.value = null
    try {
      await nodeApi.delete(id)
      const index = nodeConfigs.value.findIndex(n => n.id === id)
      if (index !== -1) {
        nodeConfigs.value.splice(index, 1)
      }
    } catch (e: any) {
      error.value = e.message || '删除Node失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  const getNodeById = (id: string) => {
    return nodeConfigs.value.find(n => n.id === id)
  }

  const getNodeTypeConfig = (type: NodeType) => {
    return nodeTypes.value.find(t => t.type === type)
  }

  return {
    nodeConfigs,
    nodeTypes,
    nodeCount,
    loading,
    error,
    getNodesByType,
    fetchList,
    fetchTypes,
    addNode,
    updateNode,
    deleteNode,
    getNodeById,
    getNodeTypeConfig
  }
})
