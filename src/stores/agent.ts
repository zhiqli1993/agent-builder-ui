import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AgentConfig, AgentNode, AgentEdge } from '@/types'
import { agentApi } from '@/api/agent'

export const useAgentStore = defineStore('agent', () => {
  // 状态
  const agents = ref<AgentConfig[]>([])
  const currentAgent = ref<AgentConfig | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const agentCount = computed(() => agents.value.length)
  const activeAgents = computed(() => agents.value.filter(a => a.status === 'active'))
  const draftAgents = computed(() => agents.value.filter(a => a.status === 'draft'))

  // 获取列表
  const fetchList = async () => {
    loading.value = true
    error.value = null
    try {
      agents.value = await agentApi.getList()
      return agents.value
    } catch (e: any) {
      error.value = e.message || '获取Agent列表失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 获取单个Agent
  const fetchById = async (id: string) => {
    loading.value = true
    error.value = null
    try {
      const agent = await agentApi.getById(id)
      currentAgent.value = agent
      // 同时更新列表中的数据
      const index = agents.value.findIndex(a => a.id === id)
      if (index !== -1) {
        agents.value[index] = agent
      } else {
        agents.value.push(agent)
      }
      return agent
    } catch (e: any) {
      error.value = e.message || '获取Agent详情失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 创建Agent
  const createAgent = async (config: { name: string; description: string }) => {
    loading.value = true
    error.value = null
    try {
      const newAgent = await agentApi.create(config)
      agents.value.push(newAgent)
      return newAgent
    } catch (e: any) {
      error.value = e.message || '创建Agent失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 更新Agent
  const updateAgent = async (id: string, config: Partial<AgentConfig>) => {
    loading.value = true
    error.value = null
    try {
      const updated = await agentApi.update(id, config)
      const index = agents.value.findIndex(a => a.id === id)
      if (index !== -1) {
        agents.value[index] = updated
      }
      if (currentAgent.value?.id === id) {
        currentAgent.value = updated
      }
      return updated
    } catch (e: any) {
      error.value = e.message || '更新Agent失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  // 删除Agent
  const deleteAgent = async (id: string) => {
    loading.value = true
    error.value = null
    try {
      await agentApi.delete(id)
      const index = agents.value.findIndex(a => a.id === id)
      if (index !== -1) {
        agents.value.splice(index, 1)
      }
    } catch (e: any) {
      error.value = e.message || '删除Agent失败'
      throw e
    } finally {
      loading.value = false
    }
  }

  const getAgentById = (id: string) => {
    return agents.value.find(a => a.id === id)
  }

  const setCurrentAgent = (id: string) => {
    currentAgent.value = agents.value.find(a => a.id === id) || null
  }

  // 节点操作
  const addAgentNode = async (agentId: string, node: Omit<AgentNode, 'id'>) => {
    try {
      const newNode = await agentApi.addNode(agentId, {
        nodeConfigId: node.nodeConfigId,
        type: node.type,
        label: node.label,
        position: node.position,
        data: node.data
      })
      // 更新本地数据
      const agent = agents.value.find(a => a.id === agentId)
      if (agent) {
        agent.nodes.push(newNode)
      }
      return newNode
    } catch (e: any) {
      throw e
    }
  }

  const updateAgentNode = async (agentId: string, nodeId: string, data: Partial<AgentNode>) => {
    try {
      const updated = await agentApi.updateNode(agentId, nodeId, data)
      const agent = agents.value.find(a => a.id === agentId)
      if (agent) {
        const nodeIndex = agent.nodes.findIndex(n => n.id === nodeId)
        if (nodeIndex !== -1) {
          agent.nodes[nodeIndex] = updated
        }
      }
      return updated
    } catch (e: any) {
      throw e
    }
  }

  const deleteAgentNode = async (agentId: string, nodeId: string) => {
    try {
      await agentApi.deleteNode(agentId, nodeId)
      const agent = agents.value.find(a => a.id === agentId)
      if (agent) {
        agent.nodes = agent.nodes.filter(n => n.id !== nodeId)
        agent.edges = agent.edges.filter(e => e.source !== nodeId && e.target !== nodeId)
      }
    } catch (e: any) {
      throw e
    }
  }

  // 边操作
  const addAgentEdge = async (agentId: string, edge: Omit<AgentEdge, 'id'>) => {
    try {
      const newEdge = await agentApi.addEdge(agentId, {
        source: edge.source,
        sourceHandle: edge.sourceHandle,
        target: edge.target,
        targetHandle: edge.targetHandle,
        animated: edge.animated
      })
      const agent = agents.value.find(a => a.id === agentId)
      if (agent) {
        agent.edges.push(newEdge)
      }
      return newEdge
    } catch (e: any) {
      throw e
    }
  }

  const deleteAgentEdge = async (agentId: string, edgeId: string) => {
    try {
      await agentApi.deleteEdge(agentId, edgeId)
      const agent = agents.value.find(a => a.id === agentId)
      if (agent) {
        agent.edges = agent.edges.filter(e => e.id !== edgeId)
      }
    } catch (e: any) {
      throw e
    }
  }

  return {
    agents,
    currentAgent,
    agentCount,
    activeAgents,
    draftAgents,
    loading,
    error,
    fetchList,
    fetchById,
    createAgent,
    updateAgent,
    deleteAgent,
    getAgentById,
    setCurrentAgent,
    addAgentNode,
    updateAgentNode,
    deleteAgentNode,
    addAgentEdge,
    deleteAgentEdge
  }
})
