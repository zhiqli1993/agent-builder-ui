<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, markRaw } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VueFlow, useVueFlow, Panel } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { MiniMap } from '@vue-flow/minimap'
import { useAgentStore } from '@/stores/agent'
import { useNodeStore } from '@/stores/node'
import { useErrorModal } from '@/composables/useErrorModal'
import CustomNode from '@/components/flow/CustomNode.vue'
import type { NodeType } from '@/types'
import { compressFlowData } from '@/utils/compress'

const route = useRoute()
const router = useRouter()
const agentStore = useAgentStore()
const nodeStore = useNodeStore()
const { showError, showInfo, showConfirm } = useErrorModal()

const { onConnect, addNodes, addEdges, project, fitView } = useVueFlow()

// 当前Agent
const agentId = computed(() => route.params.id as string)
const currentAgent = computed(() => agentStore.getAgentById(agentId.value))

// 节点和边
const nodes = ref<any[]>([])
const edges = ref<any[]>([])

// 节点类型
const nodeTypes: Record<string, any> = {
  custom: markRaw(CustomNode)
}

// 侧边栏状态
const showNodePanel = ref(true)
const selectedNode = ref<any>(null)
const selectedEdge = ref<any>(null)
const draggedNodeType = ref<string | null>(null)
const showAgentParams = ref(false) // 是否显示Agent参数配置面板

// Agent参数
const agentParameters = ref<Array<{
  name: string
  type: 'string' | 'number' | 'boolean' | 'json' | 'object'
  description: string
  required: boolean
  default: string
  placeholder: string
}>>([])

// 加载Agent数据
const loadAgentData = () => {
  if (currentAgent.value) {
    nodes.value = currentAgent.value.nodes.map(node => ({
      id: node.id,
      type: 'custom',
      position: node.position,
      data: {
        ...node.data,
        label: node.label,
        nodeType: node.type,
        nodeConfigId: node.nodeConfigId
      }
    }))
    
    edges.value = currentAgent.value.edges.map(edge => {
      // 使用固定的连接点 ID
      return {
        id: edge.id,
        source: edge.source,
        sourceHandle: edge.sourceHandle || 'output', // 默认使用 output
        target: edge.target,
        targetHandle: edge.targetHandle || 'input', // 默认使用 input
        animated: edge.animated || false,
        mappings: edge.mappings || [],  // 包含参数映射
        style: { stroke: '#00d9ff' }
      }
    })
    
    // 加载Agent参数
    if (currentAgent.value.parameters) {
      agentParameters.value = currentAgent.value.parameters.map(p => ({
        name: p.name,
        type: p.type,
        description: p.description || '',
        required: p.required || false,
        default: p.default !== undefined ? String(p.default) : '',
        placeholder: p.placeholder || ''
      }))
    } else {
      agentParameters.value = []
    }
  }
}

// 键盘事件处理
const handleKeyDown = (event: KeyboardEvent) => {
  // 防止在输入框中触发删除
  const target = event.target as HTMLElement
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) {
    return
  }
  
  // 按 Delete 或 Backspace 键删除选中的节点或边
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (selectedNode.value) {
      event.preventDefault()
      event.stopPropagation()
      console.log('Delete键被按下，删除节点:', selectedNode.value.id)
      deleteSelectedNode()
    } else if (selectedEdge.value) {
      event.preventDefault()
      event.stopPropagation()
      console.log('Delete键被按下，删除边:', selectedEdge.value.id)
      deleteSelectedEdge()
    }
  }
  
  // 按 Escape 键取消选择
  if (event.key === 'Escape') {
    selectedNode.value = null
    selectedEdge.value = null
    console.log('Escape键被按下，清除选择')
  }
}

onMounted(async () => {
  // 添加键盘事件监听（使用 capture 模式确保能捕获事件）
  document.addEventListener('keydown', handleKeyDown, true)
  
  // 先获取节点列表
  try {
    await nodeStore.fetchList()
  } catch (e) {
    console.error('获取Node列表失败', e)
  }
  
  // 获取Agent详情
  try {
    await agentStore.fetchById(agentId.value)
    if (!currentAgent.value) {
      router.push('/agents')
      return
    }
    loadAgentData()
    setTimeout(() => fitView({ padding: 0.2 }), 100)
  } catch (e) {
    console.error('获取Agent详情失败', e)
    router.push('/agents')
  }
})

onUnmounted(() => {
  // 移除键盘事件监听
  document.removeEventListener('keydown', handleKeyDown, true)
})

// 处理连接
onConnect((params) => {
  // 现在使用固定的连接点 ID（"input" 和 "output"），所以总是尝试自动匹配所有参数
  const mappings = tryAutoMapParameters(params.source, params.target)
  
  const newEdge: any = {
    ...params,
    id: `e-${params.source}-${params.target}-${Date.now()}`,
    animated: true,
    mappings: mappings,
    style: { stroke: '#00d9ff' }
  }
  addEdges([newEdge])
  
  // 自动选中新创建的边，打开参数映射配置面板
  setTimeout(() => {
    selectedEdge.value = newEdge
    selectedNode.value = null
  }, 100)
  
  // 保存到store
  if (currentAgent.value) {
    agentStore.addAgentEdge(agentId.value, {
      source: params.source,
      sourceHandle: params.sourceHandle || 'output',
      target: params.target,
      targetHandle: params.targetHandle || 'input',
      animated: true,
      mappings: newEdge.mappings
    })
  }
})

// 尝试自动匹配参数
const tryAutoMapParameters = (sourceNodeId: string, targetNodeId: string) => {
  const sourceNode = nodes.value.find(n => n.id === sourceNodeId)
  const targetNode = nodes.value.find(n => n.id === targetNodeId)
  
  if (!sourceNode || !targetNode) return []
  
  const sourceOutputs = sourceNode.data?.outputs || []
  const targetInputs = targetNode.data?.inputs || []
  
  const mappings: Array<{ sourceField: string; targetField: string }> = []
  
  // 尝试匹配：1. 相同名称 2. 相同类型
  for (const output of sourceOutputs) {
    const outputName = output.name || output.id
    const outputType = output.type
    
    // 优先匹配相同名称
    const sameNameInput = targetInputs.find(
      (input: any) => (input.name || input.id) === outputName
    )
    
    if (sameNameInput) {
      mappings.push({
        sourceField: outputName,
        targetField: sameNameInput.name || sameNameInput.id
      })
      continue
    }
    
    // 其次匹配相同类型且未映射的输入
    const sameTypeInput = targetInputs.find(
      (input: any) => {
        const inputName = input.name || input.id
        const inputType = input.type
        // 检查是否已经映射
        const alreadyMapped = mappings.some(m => m.targetField === inputName)
        return !alreadyMapped && inputType === outputType
      }
    )
    
    if (sameTypeInput) {
      mappings.push({
        sourceField: outputName,
        targetField: sameTypeInput.name || sameTypeInput.id
      })
    }
  }
  
  return mappings
}

// 拖拽相关
const onDragStart = (event: DragEvent, nodeConfig: any) => {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/vueflow', JSON.stringify(nodeConfig))
    event.dataTransfer.effectAllowed = 'move'
  }
  draggedNodeType.value = nodeConfig.type
}

const onDragOver = (event: DragEvent) => {
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
}

const onDrop = (event: DragEvent) => {
  event.preventDefault()
  draggedNodeType.value = null
  
  if (!event.dataTransfer) return
  
  const data = event.dataTransfer.getData('application/vueflow')
  if (!data) return
  
  const nodeConfig = JSON.parse(data)
  const position = project({ x: event.clientX - 280, y: event.clientY - 80 })
  
  const newNode = {
    id: `node-${Date.now()}`,
    type: 'custom',
    position,
    data: {
      label: nodeConfig.name,
      nodeType: nodeConfig.type,
      nodeConfigId: nodeConfig.id,
      inputs: nodeConfig.inputs,
      outputs: nodeConfig.outputs,
      parameters: nodeConfig.parameters
    }
  }
  
  addNodes([newNode])
  
  // 保存到store
  if (currentAgent.value) {
    agentStore.addAgentNode(agentId.value, {
      nodeConfigId: nodeConfig.id,
      type: nodeConfig.type,
      label: nodeConfig.name,
      position,
      data: newNode.data
    })
  }
}

// 节点选择
const onNodeClick = (event: any) => {
  selectedNode.value = event.node
  selectedEdge.value = null
  console.log('节点被点击:', event.node)
}

// 处理边点击
const onEdgeClick = (event: any) => {
  selectedEdge.value = event.edge
  selectedNode.value = null
  console.log('边被点击:', event.edge)
}

// 处理画布点击
const onPaneClick = () => {
  selectedNode.value = null
  selectedEdge.value = null
  console.log('画布被点击，清除选择')
}

// 删除节点
const deleteSelectedNode = async () => {
  if (!selectedNode.value || !currentAgent.value) return
  
  const confirmed = await showConfirm(
    `确定要删除节点"${selectedNode.value.data?.label || selectedNode.value.id}"吗？删除节点会同时删除所有相关的连接。`,
    {
      title: '删除节点',
      type: 'danger',
      confirmText: '删除',
      cancelText: '取消'
    }
  )
  
  if (!confirmed) return
  
  try {
    const nodeId = selectedNode.value.id
    
    // 找到所有相关的边（连接到该节点的边）
    const relatedEdges = edges.value.filter(e => 
      e.source === nodeId || e.target === nodeId
    )
    
    // 先删除所有相关的边（从后端）
    for (const edge of relatedEdges) {
      try {
        await agentStore.deleteAgentEdge(agentId.value, edge.id)
      } catch (e: any) {
        console.warn(`删除边 ${edge.id} 失败:`, e)
        // 继续删除其他边，不中断流程
      }
    }
    
    // 从本地状态中删除所有相关的边
    edges.value = edges.value.filter(e => 
      e.source !== nodeId && e.target !== nodeId
    )
    
    // 从后端删除节点
    await agentStore.deleteAgentNode(agentId.value, nodeId)
    
    // 从本地状态中删除节点
    nodes.value = nodes.value.filter(n => n.id !== nodeId)
    
    // 清除选择
    selectedNode.value = null
    
    showInfo('节点已删除', '删除成功')
  } catch (e: any) {
    console.error('删除节点失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '删除节点失败，请重试'
    showError(errorMsg, '删除失败')
  }
}

// 保存状态
const saving = ref(false)

// 保存Agent
const saveAgent = async () => {
  if (currentAgent.value && !saving.value) {
    saving.value = true
    try {
      // 准备节点和边数据
      const nodesData = nodes.value.map(n => ({
        id: n.id,
        nodeConfigId: n.data.nodeConfigId,
        type: n.data.nodeType,
        label: n.data.label,
        position: n.position,
        data: n.data
      }))
      
      const edgesData = edges.value.map(e => ({
        id: e.id,
        source: e.source,
        sourceHandle: e.sourceHandle,
        target: e.target,
        targetHandle: e.targetHandle,
        animated: e.animated,
        mappings: e.mappings || []  // 包含参数映射
      }))
      
      // 压缩节点和边数据为JSON字符串
      const flowData = compressFlowData({ nodes: nodesData, edges: edgesData })
      
      // 准备Agent参数数据（过滤掉名称为空的参数）
      const parameters = agentParameters.value
        .filter(p => p.name && p.name.trim()) // 只保存有名称的参数
        .map(p => {
          // 处理 default 值：如果是字符串则 trim，否则保持原值
          let defaultValue: any = undefined
          if (p.default !== undefined && p.default !== null && p.default !== '') {
            if (typeof p.default === 'string') {
              defaultValue = p.default.trim() || undefined
            } else {
              defaultValue = p.default
            }
          }
          
          return {
            name: p.name.trim(),
            type: p.type,
            description: p.description?.trim() || undefined,
            required: p.required || false,
            default: defaultValue,
            placeholder: p.placeholder?.trim() || undefined
          }
        })
      
      console.log('📤 agentParameters.value:', agentParameters.value)
      console.log('📤 准备保存Agent参数:', parameters)
      console.log('📤 保存数据:', { 
        agentId: agentId.value,
        flowData: flowData ? flowData.substring(0, 50) + '...' : null, 
        parameters: parameters,
        parametersLength: parameters.length
      })
      
      // 使用flowData和parameters字段保存（即使parameters是空数组也要发送）
      const updateData: any = {
        flowData: flowData
      }
      // 始终包含 parameters 字段，即使是空数组
      updateData.parameters = parameters
      
      console.log('📤 最终发送的更新数据:', updateData)
      
      await agentStore.updateAgent(agentId.value, updateData)
      
      // 重新加载Agent数据以更新本地状态（包括参数）
      await agentStore.fetchById(agentId.value)
      loadAgentData()
      
      showInfo('保存成功！', '保存成功')
    } catch (e: any) {
      console.error('保存失败', e)
      const errorMsg = e.userMessage || e.message || e.response?.data?.message || '保存失败，请重试'
      showError(errorMsg, '保存失败')
    } finally {
      saving.value = false
    }
  }
}

// 添加Agent参数
const addAgentParameter = () => {
  agentParameters.value.push({
    name: '',
    type: 'string',
    description: '',
    required: false,
    default: '',
    placeholder: ''
  })
}

// 删除Agent参数
const removeAgentParameter = (index: number) => {
  agentParameters.value.splice(index, 1)
}

// 插入Agent参数到节点参数输入框
const insertAgentParam = (paramName: string, agentParamName: string) => {
  if (!selectedNode.value) return
  
  const currentValue = selectedNode.value.data[paramName] || ''
  const paramRef = `\${${agentParamName}}`
  
  // 如果当前值不为空，在末尾添加；否则直接设置
  if (currentValue) {
    selectedNode.value.data[paramName] = currentValue + paramRef
  } else {
    selectedNode.value.data[paramName] = paramRef
  }
}

// 返回列表
const goBack = () => {
  router.push('/agents')
}

const getNodeTypeConfig = (type: NodeType) => {
  return nodeStore.getNodeTypeConfig(type)
}

// 获取节点标签
const getNodeLabel = (nodeId: string) => {
  const node = nodes.value.find(n => n.id === nodeId)
  return node?.data?.label || nodeId
}

// 获取源节点的输出字段（仅字段名）
const getSourceOutputFields = (nodeId: string) => {
  const node = nodes.value.find(n => n.id === nodeId)
  if (!node) return []
  
  // 从节点的输出端口获取字段名
  const outputs = node.data?.outputs || []
  return outputs.map((output: any) => output.name || output.id)
}

// 获取源节点的输出端口（完整信息）
const getSourceOutputPorts = (nodeId: string) => {
  const node = nodes.value.find(n => n.id === nodeId)
  if (!node) return []
  
  return node.data?.outputs || []
}

// 获取目标节点的输入字段（仅字段名）
const getTargetInputFields = (nodeId: string) => {
  const node = nodes.value.find(n => n.id === nodeId)
  if (!node) return []
  
  // 从节点的输入端口获取字段名
  const inputs = node.data?.inputs || []
  return inputs.map((input: any) => input.name || input.id)
}

// 获取目标节点的输入端口（完整信息）
const getTargetInputPorts = (nodeId: string) => {
  const node = nodes.value.find(n => n.id === nodeId)
  if (!node) return []
  
  return node.data?.inputs || []
}

// 自动匹配参数
const autoMapParameters = () => {
  if (!selectedEdge.value) return
  
  const mappings = tryAutoMapParameters(selectedEdge.value.source, selectedEdge.value.target)
  
  if (mappings.length > 0) {
    // 保留已有的映射，只添加新的
    const existingTargetFields = new Set(
      (selectedEdge.value.mappings || []).map((m: any) => m.targetField)
    )
    
    const newMappings = mappings.filter(m => !existingTargetFields.has(m.targetField))
    
    if (!selectedEdge.value.mappings) {
      selectedEdge.value.mappings = []
    }
    
    selectedEdge.value.mappings.push(...newMappings)
    
    if (newMappings.length > 0) {
      showInfo(`已自动匹配 ${newMappings.length} 个参数`, '自动匹配成功')
    } else {
      showInfo('所有参数已匹配', '提示')
    }
  } else {
    showInfo('未找到可匹配的参数', '提示')
  }
}

// 添加参数映射
const addParameterMapping = () => {
  if (!selectedEdge.value) return
  
  if (!selectedEdge.value.mappings) {
    selectedEdge.value.mappings = []
  }
  
  selectedEdge.value.mappings.push({
    sourceField: '',
    targetField: ''
  })
  
  // 添加映射后，如果这是第一个映射，尝试自动设置 handle
  if (selectedEdge.value.mappings.length === 1) {
    updateEdgeHandlesFromMappings()
  }
}

// 删除参数映射
const removeParameterMapping = (index: number) => {
  if (selectedEdge.value?.mappings) {
    selectedEdge.value.mappings.splice(index, 1)
    updateEdgeHandlesFromMappings()
  }
}

// 根据参数映射更新边的 handle 连接点（现在使用固定的连接点，不需要更新）
const updateEdgeHandlesFromMappings = () => {
  // 现在使用固定的连接点 ID（"input" 和 "output"），不需要根据映射更新
  // 保留此函数以避免调用错误，但不执行任何操作
}

// 删除边
const deleteSelectedEdge = async () => {
  if (!selectedEdge.value || !currentAgent.value) return
  
  const confirmed = await showConfirm(
    '确定要删除这条连接吗？',
    {
      title: '删除连接',
      type: 'danger',
      confirmText: '删除',
      cancelText: '取消'
    }
  )
  
  if (!confirmed) return
  
  try {
    const edgeId = selectedEdge.value.id
    
    // 从本地状态中删除边
    edges.value = edges.value.filter(e => e.id !== edgeId)
    
    // 从后端删除边
    await agentStore.deleteAgentEdge(agentId.value, edgeId)
    
    // 清除选择
    selectedEdge.value = null
    
    showInfo('连接已删除', '删除成功')
  } catch (e: any) {
    console.error('删除连接失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '删除连接失败，请重试'
    showError(errorMsg, '删除失败')
  }
}
</script>

<template>
  <div class="editor-container">
    <!-- 顶部工具栏 -->
    <div class="editor-toolbar">
      <div class="toolbar-left">
        <button class="btn-back" @click="goBack">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          返回
        </button>
        <div class="agent-info" v-if="currentAgent">
          <h2 class="agent-title">{{ currentAgent.name }}</h2>
          <span class="agent-status" :class="currentAgent.status">
            {{ currentAgent.status === 'active' ? '运行中' : currentAgent.status === 'draft' ? '草稿' : '已归档' }}
          </span>
        </div>
      </div>
      <div class="toolbar-actions">
        <button class="btn btn-secondary" @click="showAgentParams = !showAgentParams" :class="{ active: showAgentParams }">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <circle cx="12" cy="12" r="3"/>
            <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"/>
          </svg>
          Agent参数
        </button>
        <button class="btn btn-secondary" @click="fitView({ padding: 0.2 })">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
          </svg>
          适应画布
        </button>
        <button class="btn btn-primary" @click="saveAgent">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
            <polyline points="17 21 17 13 7 13 7 21"/>
            <polyline points="7 3 7 8 15 8"/>
          </svg>
          保存
        </button>
      </div>
    </div>

    <div class="editor-main">
      <!-- 左侧节点面板 -->
      <div class="node-panel" :class="{ collapsed: !showNodePanel }">
        <div class="panel-header">
          <h3>节点库</h3>
          <button class="toggle-btn" @click="showNodePanel = !showNodePanel">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polyline :points="showNodePanel ? '15 18 9 12 15 6' : '9 18 15 12 9 6'"/>
            </svg>
          </button>
        </div>
        
        <div class="panel-content" v-if="showNodePanel">
          <div class="node-category" v-for="nodeType in nodeStore.nodeTypes" :key="nodeType.type">
            <div class="category-title">{{ nodeType.icon }} {{ nodeType.name }}</div>
            <div class="draggable-nodes">
              <div
                v-for="nodeConfig in nodeStore.getNodesByType(nodeType.type)"
                :key="nodeConfig.id"
                class="draggable-node"
                :style="{ '--node-color': nodeType.color }"
                draggable="true"
                @dragstart="onDragStart($event, nodeConfig)"
              >
                <div class="node-icon">{{ nodeType.icon }}</div>
                <div class="node-info">
                  <div class="node-name">{{ nodeConfig.name }}</div>
                  <div class="node-desc">{{ nodeConfig.description }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 画布区域 -->
      <div 
        class="canvas-area"
        @drop="onDrop"
        @dragover="onDragOver"
      >
        <VueFlow
          v-model:nodes="nodes"
          v-model:edges="edges"
          :node-types="nodeTypes"
          :default-edge-options="{ type: 'smoothstep', animated: true }"
          :snap-to-grid="true"
          :snap-grid="[15, 15]"
          fit-view-on-init
          @node-click="onNodeClick"
          @edge-click="onEdgeClick"
          @pane-click="onPaneClick"
        >
          <Background pattern-color="#1a2332" :gap="20" />
          <Controls />
          <MiniMap 
            :node-color="(node: any) => getNodeTypeConfig(node.data?.nodeType)?.color || '#666'" 
            :mask-color="'rgba(10, 14, 23, 0.8)'"
          />
          
          <Panel position="top-center" class="canvas-hint">
            <div v-if="nodes.length === 0" class="empty-hint">
              <span>👆 从左侧拖拽节点到画布开始构建</span>
            </div>
          </Panel>
        </VueFlow>
        
        <!-- 拖拽提示 -->
        <div v-if="draggedNodeType" class="drop-zone-hint">
          释放以添加节点
        </div>
      </div>

      <!-- 右侧属性面板 -->
      <div class="property-panel" :class="{ active: selectedNode || selectedEdge || showAgentParams }">
        <template v-if="selectedEdge">
          <!-- 边参数映射配置 -->
          <div class="panel-header">
            <h3>参数映射配置</h3>
            <div class="header-actions">
              <button class="btn-delete" @click="deleteSelectedEdge" title="删除连接">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
              <button class="close-btn" @click="selectedEdge = null">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
          
          <div class="panel-content">
            <div class="property-group">
              <label class="label">连接信息</label>
              <div class="edge-info">
                <div class="edge-node">
                  <span class="node-label">源节点:</span>
                  <span class="node-name">{{ getNodeLabel(selectedEdge.source) }}</span>
                </div>
                <div class="edge-arrow">→</div>
                <div class="edge-node">
                  <span class="node-label">目标节点:</span>
                  <span class="node-name">{{ getNodeLabel(selectedEdge.target) }}</span>
                </div>
              </div>
            </div>

            <div class="property-group">
              <div class="group-header">
                <label class="label">参数映射</label>
                <div class="header-actions">
                  <button class="btn btn-sm btn-secondary" @click="autoMapParameters" title="自动匹配参数">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                      <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                      <line x1="12" y1="22.08" x2="12" y2="12"/>
                    </svg>
                    自动匹配
                  </button>
                  <button class="btn btn-sm btn-primary" @click="addParameterMapping">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                      <line x1="12" y1="5" x2="12" y2="19"/>
                      <line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                    添加映射
                  </button>
                </div>
              </div>
              
              <!-- 源节点输出参数列表 -->
              <div class="param-preview" v-if="getSourceOutputFields(selectedEdge.source).length > 0">
                <div class="preview-title">源节点输出参数</div>
                <div class="preview-list">
                  <div 
                    v-for="output in getSourceOutputPorts(selectedEdge.source)" 
                    :key="output.id || output.name"
                    class="preview-item"
                  >
                    <span class="preview-name">{{ output.name || output.id }}</span>
                    <span class="preview-type">{{ output.type }}</span>
                  </div>
                </div>
              </div>
              
              <!-- 目标节点输入参数列表 -->
              <div class="param-preview" v-if="getTargetInputFields(selectedEdge.target).length > 0">
                <div class="preview-title">目标节点输入参数</div>
                <div class="preview-list">
                  <div 
                    v-for="input in getTargetInputPorts(selectedEdge.target)" 
                    :key="input.id || input.name"
                    class="preview-item"
                  >
                    <span class="preview-name">{{ input.name || input.id }}</span>
                    <span class="preview-type">{{ input.type }}</span>
                  </div>
                </div>
              </div>
              
              <div v-if="selectedEdge.mappings && selectedEdge.mappings.length > 0" class="mapping-list">
                <div v-for="(mapping, index) in selectedEdge.mappings" :key="index" class="mapping-item">
                  <div class="mapping-row">
                    <div class="mapping-field">
                      <label class="field-label">源字段</label>
                      <select 
                        v-model="mapping.sourceField" 
                        class="input"
                        @change="updateEdgeHandlesFromMappings"
                      >
                        <option value="">请选择源字段</option>
                        <option 
                          v-for="output in getSourceOutputPorts(selectedEdge.source)" 
                          :key="output.name || output.id" 
                          :value="output.name || output.id"
                        >
                          {{ output.name || output.id }} ({{ output.type }})
                        </option>
                      </select>
                    </div>
                    <div class="mapping-arrow">→</div>
                    <div class="mapping-field">
                      <label class="field-label">目标字段</label>
                      <select 
                        v-model="mapping.targetField" 
                        class="input"
                        @change="updateEdgeHandlesFromMappings"
                      >
                        <option value="">请选择目标字段</option>
                        <option 
                          v-for="input in getTargetInputPorts(selectedEdge.target)" 
                          :key="input.name || input.id" 
                          :value="input.name || input.id"
                        >
                          {{ input.name || input.id }} ({{ input.type }})
                        </option>
                      </select>
                    </div>
                    <button class="btn-icon" @click="removeParameterMapping(index)" title="删除映射">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
              <div v-else class="empty-mappings">
                <p>暂无参数映射，点击"添加映射"配置参数传递关系</p>
              </div>
            </div>
          </div>
        </template>
        
        <template v-else-if="selectedNode">
          <div class="panel-header">
            <h3>节点属性</h3>
            <div class="header-actions">
              <button class="btn-delete" @click="deleteSelectedNode" title="删除节点">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            </div>
          </div>
          
          <div class="panel-content">
            <div class="property-group">
              <label class="label">节点名称</label>
              <input 
                v-model="selectedNode.data.label" 
                type="text" 
                class="input"
              />
            </div>
            
            <div class="property-group">
              <label class="label">节点类型</label>
              <div class="type-badge" :style="{ '--color': getNodeTypeConfig(selectedNode.data.nodeType)?.color }">
                {{ getNodeTypeConfig(selectedNode.data.nodeType)?.icon }}
                {{ getNodeTypeConfig(selectedNode.data.nodeType)?.name }}
              </div>
            </div>
            
            <div class="property-group" v-if="selectedNode.data.inputs?.length">
              <label class="label">输入端口</label>
              <div class="port-list">
                <div v-for="input in selectedNode.data.inputs" :key="input.id" class="port-item">
                  <span class="port-name">{{ input.name }}</span>
                  <span class="port-type">{{ input.type }}</span>
                </div>
              </div>
            </div>
            
            <div class="property-group" v-if="selectedNode.data.outputs?.length">
              <label class="label">输出端口</label>
              <div class="port-list">
                <div v-for="output in selectedNode.data.outputs" :key="output.id" class="port-item">
                  <span class="port-name">{{ output.name }}</span>
                  <span class="port-type">{{ output.type }}</span>
                </div>
              </div>
            </div>
            
            <div class="property-group" v-if="selectedNode.data.parameters?.length">
              <label class="label">参数配置</label>
              <div class="param-list">
                <div v-for="param in selectedNode.data.parameters" :key="param.id" class="param-item">
                  <label class="param-label">{{ param.label }}</label>
                  <div class="param-input-wrapper">
                    <input 
                      v-if="param.type === 'string' || param.type === 'number'"
                      v-model="selectedNode.data[param.name]"
                      :type="param.type === 'number' ? 'number' : 'text'"
                      class="input"
                      :placeholder="param.placeholder || (agentParameters.length > 0 ? '输入值或使用 ${参数名} 引用Agent参数' : param.placeholder)"
                    />
                    <textarea
                      v-else-if="param.type === 'textarea'"
                      v-model="selectedNode.data[param.name]"
                      class="input textarea"
                      :placeholder="param.placeholder || (agentParameters.length > 0 ? '输入值或使用 ${参数名} 引用Agent参数' : param.placeholder)"
                      rows="3"
                    ></textarea>
                    <select
                      v-else-if="param.type === 'select'"
                      v-model="selectedNode.data[param.name]"
                      class="input"
                    >
                      <option v-for="opt in param.options" :key="opt.value" :value="opt.value">
                        {{ opt.label }}
                      </option>
                    </select>
                  </div>
                  <!-- Agent参数提示 -->
                  <div v-if="agentParameters.length > 0 && (param.type === 'string' || param.type === 'textarea')" class="agent-params-hint">
                    <span class="hint-label">可用参数：</span>
                    <span 
                      v-for="agentParam in agentParameters" 
                      :key="agentParam.name"
                      class="param-tag"
                      @click="insertAgentParam(param.name, agentParam.name)"
                      :title="agentParam.description || agentParam.name"
                    >
                      ${ {{ agentParam.name }} }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
        
        <template v-else-if="showAgentParams">
          <!-- Agent参数配置面板 -->
          <div class="panel-header">
            <h3>Agent参数配置</h3>
            <button class="close-btn" @click="showAgentParams = false">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          
          <div class="panel-content">
            <div class="property-group">
              <div class="group-header">
                <label class="label">参数列表</label>
                <button class="btn btn-sm btn-primary" @click="addAgentParameter">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                  添加参数
                </button>
              </div>
              
              <div v-if="agentParameters.length === 0" class="empty-params">
                <p>暂无参数，点击上方按钮添加</p>
              </div>
              
              <div v-else class="agent-params-list">
                <div 
                  v-for="(param, index) in agentParameters" 
                  :key="index"
                  class="agent-param-item"
                >
                  <div class="param-row">
                    <div class="param-field">
                      <label>参数名</label>
                      <input 
                        v-model="param.name" 
                        type="text" 
                        class="input input-small" 
                        placeholder="参数名称"
                      />
                    </div>
                    <div class="param-field">
                      <label>类型</label>
                      <select v-model="param.type" class="input input-small">
                        <option value="string">字符串</option>
                        <option value="number">数字</option>
                        <option value="boolean">布尔值</option>
                        <option value="json">JSON</option>
                        <option value="object">对象</option>
                      </select>
                    </div>
                    <div class="param-field">
                      <label>
                        <input 
                          type="checkbox" 
                          v-model="param.required"
                          class="checkbox"
                        />
                        必填
                      </label>
                    </div>
                    <button 
                      type="button" 
                      class="btn-icon-small danger" 
                      @click="removeAgentParameter(index)"
                      title="删除参数"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                  <div class="param-row">
                    <div class="param-field full-width">
                      <label>描述</label>
                      <input 
                        v-model="param.description" 
                        type="text" 
                        class="input input-small" 
                        placeholder="参数描述（可选）"
                      />
                    </div>
                  </div>
                  <div class="param-row">
                    <div class="param-field full-width">
                      <label>默认值</label>
                      <input 
                        v-model="param.default" 
                        type="text" 
                        class="input input-small" 
                        placeholder="默认值（可选）"
                      />
                    </div>
                  </div>
                  <div class="param-row">
                    <div class="param-field full-width">
                      <label>占位符</label>
                      <input 
                        v-model="param.placeholder" 
                        type="text" 
                        class="input input-small" 
                        placeholder="输入框占位符（可选）"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
        
        <div v-else class="empty-panel">
          <div class="empty-icon">👆</div>
          <p>点击画布中的节点查看属性</p>
          <p class="empty-hint">或点击顶部"Agent参数"按钮配置参数</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
/* Vue Flow 样式覆盖 */
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
@import '@vue-flow/controls/dist/style.css';
@import '@vue-flow/minimap/dist/style.css';

.vue-flow {
  background: var(--bg-deep) !important;
}

.vue-flow__edge-path {
  stroke: var(--color-primary) !important;
  stroke-width: 2 !important;
}

.vue-flow__edge.selected .vue-flow__edge-path {
  stroke: var(--color-accent) !important;
}

.vue-flow__handle {
  width: 12px !important;
  height: 12px !important;
  background: var(--bg-elevated) !important;
  border: 2px solid var(--color-primary) !important;
}

.vue-flow__handle:hover {
  background: var(--color-primary) !important;
}

.vue-flow__controls {
  background: var(--bg-card) !important;
  border: 1px solid var(--border-color) !important;
  border-radius: var(--radius-md) !important;
  box-shadow: var(--shadow-md) !important;
}

.vue-flow__controls-button {
  background: transparent !important;
  border: none !important;
  color: var(--text-secondary) !important;
}

.vue-flow__controls-button:hover {
  background: var(--bg-hover) !important;
  color: var(--color-primary) !important;
}

.vue-flow__minimap {
  background: var(--bg-card) !important;
  border: 1px solid var(--border-color) !important;
  border-radius: var(--radius-md) !important;
}
</style>

<style scoped>
.editor-container {
  height: calc(100vh - 80px);
  display: flex;
  flex-direction: column;
  margin: -24px;
  background: var(--bg-deep);
}

.editor-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  background: var(--bg-dark);
  border-bottom: 1px solid var(--border-color);
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.btn-back {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: 13px;
  transition: all var(--transition-fast);
}

.btn-back:hover {
  background: var(--bg-hover);
  color: var(--color-primary);
}

.agent-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.agent-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.agent-status {
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 4px;
  font-weight: 500;
}

.agent-status.active {
  background: rgba(0, 230, 118, 0.15);
  color: var(--color-success);
}

.agent-status.draft {
  background: rgba(255, 170, 0, 0.15);
  color: var(--color-warning);
}

.toolbar-actions {
  display: flex;
  gap: 12px;
}

.editor-main {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* 节点面板 */
.node-panel {
  width: 280px;
  background: var(--bg-dark);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  transition: width var(--transition-normal);
  flex-shrink: 0;
}

.node-panel.collapsed {
  width: 48px;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.panel-header h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.node-panel.collapsed .panel-header h3 {
  display: none;
}

.toggle-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.toggle-btn:hover {
  background: var(--bg-hover);
  color: var(--color-primary);
}

.panel-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.node-category {
  margin-bottom: 16px;
}

.category-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 8px;
  padding: 0 4px;
}

.draggable-nodes {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.draggable-node {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  cursor: grab;
  transition: all var(--transition-fast);
  border-left: 3px solid var(--node-color);
}

.draggable-node:hover {
  background: var(--bg-elevated);
  border-color: var(--node-color);
  transform: translateX(4px);
}

.draggable-node:active {
  cursor: grabbing;
}

.node-icon {
  font-size: 18px;
  flex-shrink: 0;
}

.node-info {
  flex: 1;
  min-width: 0;
}

.node-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.node-desc {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 画布区域 */
.canvas-area {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.canvas-hint {
  pointer-events: none;
}

.empty-hint {
  padding: 12px 20px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  font-size: 14px;
  color: var(--text-secondary);
}

.drop-zone-hint {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 20px 40px;
  background: rgba(0, 217, 255, 0.1);
  border: 2px dashed var(--color-primary);
  border-radius: var(--radius-lg);
  font-size: 16px;
  color: var(--color-primary);
  pointer-events: none;
  animation: pulse 1.5s ease-in-out infinite;
}

/* 属性面板 */
.property-panel {
  width: 300px;
  background: var(--bg-dark);
  border-left: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  transition: all var(--transition-normal);
  flex-shrink: 0;
}

.property-panel:not(.active) {
  width: 0;
  overflow: hidden;
}

.property-panel .panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.btn-delete {
  width: 32px;
  height: 32px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 82, 82, 0.1);
  border: 1px solid rgba(255, 82, 82, 0.3);
  border-radius: var(--radius-sm);
  color: var(--color-error);
  cursor: pointer;
  transition: all var(--transition-fast);
  flex-shrink: 0;
}

.btn-delete:hover {
  background: var(--color-error);
  border-color: var(--color-error);
  color: white;
}

.btn-delete:active {
  transform: scale(0.95);
}

.property-group {
  margin-bottom: 16px;
}

.type-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: color-mix(in srgb, var(--color) 15%, transparent);
  border: 1px solid var(--color);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--color);
}

.port-list,
.param-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.port-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
}

.port-name {
  font-size: 13px;
  color: var(--text-primary);
}

.port-type {
  font-size: 11px;
  color: var(--text-muted);
  font-family: var(--font-mono);
}

.param-item {
  margin-bottom: 12px;
}

.param-label {
  display: block;
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.textarea {
  resize: vertical;
  min-height: 60px;
}

.empty-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  padding: 20px;
  text-align: center;
}

.empty-icon {
  font-size: 32px;
  margin-bottom: 12px;
}

.empty-panel p {
  font-size: 13px;
}

.empty-hint {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 8px;
}

/* Agent参数配置样式 */
.group-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.empty-params {
  padding: 20px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
  background: var(--bg-elevated);
  border-radius: 6px;
  border: 1px dashed var(--border-color);
}

.agent-params-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.agent-param-item {
  padding: 12px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: 6px;
}

.param-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  align-items: flex-end;
}

.param-row:last-child {
  margin-bottom: 0;
}

.param-field {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.param-field.full-width {
  flex: 1 1 100%;
}

.param-field label {
  font-size: 11px;
  color: var(--text-secondary);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}

.input-small {
  padding: 6px 10px;
  font-size: 12px;
}

.checkbox {
  width: 14px;
  height: 14px;
  cursor: pointer;
}

.btn-icon-small {
  padding: 4px 6px;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  flex-shrink: 0;
}

.btn-icon-small:hover {
  border-color: var(--color-error);
  color: var(--color-error);
}

.btn-icon-small.danger:hover {
  border-color: var(--color-error);
  color: var(--color-error);
}

.close-btn {
  padding: 4px;
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: var(--bg-elevated);
  color: var(--text-primary);
}

.btn.active {
  background: var(--color-primary);
  color: #000;
}

/* 节点参数配置中使用Agent参数 */
.param-input-wrapper {
  position: relative;
}

.agent-params-hint {
  margin-top: 6px;
  padding: 8px;
  background: var(--bg-elevated);
  border-radius: 4px;
  font-size: 11px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.hint-label {
  color: var(--text-muted);
  font-weight: 500;
}

.param-tag {
  padding: 2px 8px;
  background: rgba(0, 217, 255, 0.15);
  border: 1px solid rgba(0, 217, 255, 0.3);
  border-radius: 4px;
  color: var(--color-primary);
  cursor: pointer;
  font-family: var(--font-mono, 'Courier New', monospace);
  font-size: 11px;
  transition: all 0.2s;
}

.param-tag:hover {
  background: rgba(0, 217, 255, 0.25);
  border-color: var(--color-primary);
  transform: translateY(-1px);
}

/* 边参数映射配置样式 */
.edge-info {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
}

.edge-node {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.node-label {
  font-size: 11px;
  color: var(--text-muted);
}

.node-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.edge-arrow {
  color: var(--color-primary);
  font-size: 18px;
  font-weight: bold;
}

.group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.btn-sm {
  padding: 4px 8px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.mapping-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mapping-item {
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
}

.mapping-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mapping-field {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
}

.mapping-arrow {
  color: var(--color-primary);
  font-size: 16px;
  flex-shrink: 0;
  margin-top: 20px; /* 与输入框对齐 */
}

.btn-icon {
  width: 28px;
  height: 28px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
  flex-shrink: 0;
  margin-top: 20px; /* 与输入框对齐 */
}

.btn-icon:hover {
  background: var(--bg-hover);
  border-color: var(--color-error);
  color: var(--color-error);
}

.empty-mappings {
  padding: 20px;
  text-align: center;
  color: var(--text-muted);
  font-size: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  border: 1px dashed var(--border-color);
}

.close-btn {
  width: 28px;
  height: 28px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
  border-radius: var(--radius-sm);
}

.close-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.header-actions {
  display: flex;
  gap: 8px;
}

.btn-secondary {
  background: var(--bg-elevated);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover {
  background: var(--bg-hover);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.param-preview {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
}

.preview-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preview-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  background: var(--bg-dark);
  border-radius: var(--radius-xs);
  font-size: 12px;
}

.preview-name {
  color: var(--text-primary);
  font-weight: 500;
}

.preview-type {
  color: var(--text-muted);
  font-size: 10px;
  padding: 2px 6px;
  background: var(--bg-deep);
  border-radius: var(--radius-xs);
  font-family: var(--font-mono);
}
</style>

