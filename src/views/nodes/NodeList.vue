<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useNodeStore } from '@/stores/node'
import { useErrorModal } from '@/composables/useErrorModal'
import type { NodeConfig, NodeType } from '@/types'

const nodeStore = useNodeStore()
const { showError, showConfirm } = useErrorModal()

const showModal = ref(false)
const editingNode = ref<NodeConfig | null>(null)
const searchQuery = ref('')
const activeTypeFilter = ref<NodeType | 'all'>('all')
const submitting = ref(false)

// 页面加载时获取数据
onMounted(async () => {
  try {
    await nodeStore.fetchList()
  } catch (e) {
    console.error('获取Node列表失败', e)
  }
})

// 表单数据
const formData = ref({
  name: '',
  type: 'custom' as NodeType,
  description: '',
  inputs: [] as { id: string; name: string; type: string; required: boolean }[],
  outputs: [] as { id: string; name: string; type: string; required: boolean }[],
  parameters: [] as any[],
  code: ''
})

const filteredNodes = computed(() => {
  let nodes = nodeStore.nodeConfigs
  
  if (activeTypeFilter.value !== 'all') {
    nodes = nodes.filter(n => n.type === activeTypeFilter.value)
  }
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase()
    nodes = nodes.filter(n => 
      n.name.toLowerCase().includes(query) ||
      n.description.toLowerCase().includes(query)
    )
  }
  
  return nodes
})

const openModal = (node?: NodeConfig) => {
  if (node) {
    editingNode.value = node
    formData.value = {
      name: node.name,
      type: node.type,
      description: node.description,
      inputs: node.inputs.map(i => ({ ...i, required: i.required || false })),
      outputs: node.outputs.map(o => ({ ...o, required: o.required || false })),
      parameters: [...node.parameters],
      code: node.code || ''
    }
  } else {
    editingNode.value = null
    formData.value = {
      name: '',
      type: 'custom',
      description: '',
      inputs: [],
      outputs: [],
      parameters: [],
      code: ''
    }
  }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingNode.value = null
}

const handleSubmit = async () => {
  submitting.value = true
  try {
    if (editingNode.value) {
      await nodeStore.updateNode(editingNode.value.id, formData.value)
    } else {
      await nodeStore.addNode(formData.value)
    }
    closeModal()
  } catch (e) {
    console.error('保存失败', e)
  } finally {
    submitting.value = false
  }
}

const handleDelete = async (id: string) => {
  const confirmed = await showConfirm('确定要删除这个节点吗？删除后引用此节点的Agent可能会受影响。', {
    title: '删除节点',
    type: 'danger',
    confirmText: '删除'
  })
  if (!confirmed) return
  
  try {
    await nodeStore.deleteNode(id)
  } catch (e: any) {
    console.error('删除失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '删除失败，请重试'
    showError(errorMsg, '删除失败')
  }
}

// 导出单个Node配置
const handleExport = (node: NodeConfig) => {
  try {
    const exportData = {
      name: node.name,
      type: node.type,
      description: node.description,
      icon: node.icon,
      color: node.color,
      inputs: node.inputs,
      outputs: node.outputs,
      parameters: node.parameters,
      code: node.code
    }
    const jsonStr = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${node.name.replace(/\s+/g, '_')}_node_config.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error: any) {
    console.error('导出失败:', error)
    showError('导出失败，请重试', '导出失败')
  }
}

// 批量导出
const handleExportAll = () => {
  try {
    const exportData = filteredNodes.value.map(node => ({
      name: node.name,
      type: node.type,
      description: node.description,
      icon: node.icon,
      color: node.color,
      inputs: node.inputs,
      outputs: node.outputs,
      parameters: node.parameters,
      code: node.code
    }))
    const jsonStr = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `node_configs_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error: any) {
    console.error('导出失败:', error)
    showError('导出失败，请重试', '导出失败')
  }
}

const addInput = () => {
  formData.value.inputs.push({
    id: `input_${Date.now()}`,
    name: '',
    type: 'string',
    required: false
  })
}

const removeInput = (index: number) => {
  formData.value.inputs.splice(index, 1)
}

const addOutput = () => {
  formData.value.outputs.push({
    id: `output_${Date.now()}`,
    name: '',
    type: 'string',
    required: false
  })
}

const removeOutput = (index: number) => {
  formData.value.outputs.splice(index, 1)
}

const getTypeColor = (type: NodeType) => {
  return nodeStore.getNodeTypeConfig(type)?.color || '#666'
}

const getTypeIcon = (type: NodeType) => {
  return nodeStore.getNodeTypeConfig(type)?.icon || '⚡'
}
</script>

<template>
  <div class="node-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <p class="page-desc">管理可复用的Node节点，构建Agent的基础组件</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="handleExportAll" :disabled="filteredNodes.length === 0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          导出全部
        </button>
        <button class="btn btn-primary" @click="openModal()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          新建Node
        </button>
      </div>
    </div>

    <!-- 工具栏 -->
    <div class="toolbar">
      <div class="search-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
          <circle cx="11" cy="11" r="8"/>
          <path d="M21 21l-4.35-4.35"/>
        </svg>
        <input 
          v-model="searchQuery"
          type="text" 
          placeholder="搜索节点..." 
          class="search-input"
        />
      </div>
      <div class="type-filters">
        <button 
          class="type-filter"
          :class="{ active: activeTypeFilter === 'all' }"
          @click="activeTypeFilter = 'all'"
        >
          全部
        </button>
        <button 
          v-for="nodeType in nodeStore.nodeTypes" 
          :key="nodeType.type"
          class="type-filter"
          :class="{ active: activeTypeFilter === nodeType.type }"
          :style="{ '--type-color': nodeType.color }"
          @click="activeTypeFilter = nodeType.type"
        >
          {{ nodeType.icon }} {{ nodeType.name }}
        </button>
      </div>
    </div>

    <!-- 节点列表 -->
    <div class="node-grid">
      <div 
        v-for="node in filteredNodes" 
        :key="node.id"
        class="node-card"
        :style="{ '--node-color': getTypeColor(node.type) }"
      >
        <div class="card-header">
          <div class="node-icon" :style="{ background: getTypeColor(node.type) }">
            {{ getTypeIcon(node.type) }}
          </div>
          <div class="node-type-badge">{{ node.type }}</div>
          <div class="card-actions">
            <button class="icon-btn" @click.stop="handleExport(node)" title="导出">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </button>
            <button class="icon-btn" @click="openModal(node)" title="编辑">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="icon-btn danger" @click="handleDelete(node.id)" title="删除">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
        
        <h3 class="node-name">{{ node.name }}</h3>
        <p class="node-desc">{{ node.description }}</p>
        
        <div class="node-ports">
          <div class="ports-section">
            <div class="ports-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 16 12 12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              输入 ({{ node.inputs.length }})
            </div>
            <div class="port-tags">
              <span v-for="input in node.inputs" :key="input.id" class="port-tag input">
                {{ input.name }}
              </span>
              <span v-if="node.inputs.length === 0" class="no-ports">无</span>
            </div>
          </div>
          <div class="ports-section">
            <div class="ports-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="8 12 12 16 16 12"/>
                <line x1="12" y1="8" x2="12" y2="16"/>
              </svg>
              输出 ({{ node.outputs.length }})
            </div>
            <div class="port-tags">
              <span v-for="output in node.outputs" :key="output.id" class="port-tag output">
                {{ output.name }}
              </span>
              <span v-if="node.outputs.length === 0" class="no-ports">无</span>
            </div>
          </div>
        </div>
        
        <div class="card-footer">
          <span class="param-count">{{ node.parameters.length }} 个参数</span>
          <span class="update-time">{{ new Date(node.updatedAt).toLocaleDateString() }}</span>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="filteredNodes.length === 0" class="empty-state">
        <div class="empty-icon">🔧</div>
        <p>没有找到匹配的节点</p>
        <button class="btn btn-secondary" @click="openModal()">创建新节点</button>
      </div>
    </div>

    <!-- 模态框 -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal-large">
            <div class="modal-header">
              <h3>{{ editingNode ? '编辑节点' : '新建节点' }}</h3>
              <button class="close-btn" @click="closeModal">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            
            <form class="modal-body" @submit.prevent="handleSubmit">
              <div class="form-section">
                <h4 class="section-title">基本信息</h4>
                <div class="form-row">
                  <div class="form-group">
                    <label class="label">节点名称</label>
                    <input v-model="formData.name" type="text" class="input" placeholder="例如：API调用" required />
                  </div>
                  <div class="form-group">
                    <label class="label">节点类型</label>
                    <select v-model="formData.type" class="input">
                      <option v-for="t in nodeStore.nodeTypes" :key="t.type" :value="t.type">
                        {{ t.icon }} {{ t.name }}
                      </option>
                    </select>
                  </div>
                </div>
                <div class="form-group">
                  <label class="label">节点描述</label>
                  <textarea v-model="formData.description" class="input textarea" placeholder="描述节点的功能..." rows="2"></textarea>
                </div>
              </div>
              
              <div class="form-section">
                <div class="section-header">
                  <h4 class="section-title">输入端口</h4>
                  <button type="button" class="btn-add" @click="addInput">+ 添加输入</button>
                </div>
                <div class="ports-list">
                  <div v-for="(input, index) in formData.inputs" :key="input.id" class="port-item">
                    <input v-model="input.name" type="text" class="input" placeholder="端口名称" />
                    <select v-model="input.type" class="input">
                      <option value="string">String</option>
                      <option value="number">Number</option>
                      <option value="boolean">Boolean</option>
                      <option value="object">Object</option>
                      <option value="array">Array</option>
                      <option value="any">Any</option>
                    </select>
                    <label class="checkbox-label">
                      <input type="checkbox" v-model="input.required" />
                      必需
                    </label>
                    <button type="button" class="btn-remove" @click="removeInput(index)">×</button>
                  </div>
                  <p v-if="formData.inputs.length === 0" class="empty-ports">暂无输入端口</p>
                </div>
              </div>
              
              <div class="form-section">
                <div class="section-header">
                  <h4 class="section-title">输出端口</h4>
                  <button type="button" class="btn-add" @click="addOutput">+ 添加输出</button>
                </div>
                <div class="ports-list">
                  <div v-for="(output, index) in formData.outputs" :key="output.id" class="port-item">
                    <input v-model="output.name" type="text" class="input" placeholder="端口名称" />
                    <select v-model="output.type" class="input">
                      <option value="string">String</option>
                      <option value="number">Number</option>
                      <option value="boolean">Boolean</option>
                      <option value="object">Object</option>
                      <option value="array">Array</option>
                      <option value="any">Any</option>
                    </select>
                    <label class="checkbox-label">
                      <input type="checkbox" v-model="output.required" />
                      必需
                    </label>
                    <button type="button" class="btn-remove" @click="removeOutput(index)">×</button>
                  </div>
                  <p v-if="formData.outputs.length === 0" class="empty-ports">暂无输出端口</p>
                </div>
              </div>
              
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" @click="closeModal">取消</button>
                <button type="submit" class="btn btn-primary">
                  {{ editingNode ? '保存修改' : '创建节点' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.node-page {
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.page-desc {
  color: var(--text-secondary);
  font-size: 14px;
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  max-width: 400px;
}

.search-box svg {
  color: var(--text-muted);
}

.search-input {
  flex: 1;
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
}

.type-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.type-filter {
  padding: 8px 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.type-filter:hover {
  border-color: var(--type-color, var(--color-primary));
  color: var(--type-color, var(--color-primary));
}

.type-filter.active {
  background: var(--type-color, var(--color-primary));
  border-color: var(--type-color, var(--color-primary));
  color: var(--bg-deep);
}

.node-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 20px;
}

.node-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 20px;
  transition: all var(--transition-normal);
  border-top: 3px solid var(--node-color);
}

.node-card:hover {
  border-color: var(--node-color);
  transform: translateY(-2px);
  box-shadow: 0 0 20px color-mix(in srgb, var(--node-color) 30%, transparent);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.node-icon {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
}

.node-type-badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--node-color);
  text-transform: uppercase;
  letter-spacing: 1px;
  background: color-mix(in srgb, var(--node-color) 15%, transparent);
  padding: 4px 8px;
  border-radius: 4px;
}

.card-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--color-primary);
}

.icon-btn.danger:hover {
  color: var(--color-error);
}

.node-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.node-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 16px;
  line-height: 1.5;
}

.node-ports {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  margin-bottom: 16px;
}

.ports-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.port-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.port-tag {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 4px;
  font-family: var(--font-mono);
}

.port-tag.input {
  background: rgba(0, 217, 255, 0.15);
  color: var(--color-primary);
}

.port-tag.output {
  background: rgba(0, 230, 118, 0.15);
  color: var(--color-success);
}

.no-ports {
  font-size: 11px;
  color: var(--text-muted);
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.param-count {
  font-size: 12px;
  color: var(--text-muted);
}

.update-time {
  font-size: 12px;
  color: var(--text-muted);
}

.empty-state {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  background: var(--bg-card);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-lg);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-state p {
  color: var(--text-secondary);
  margin-bottom: 16px;
}

/* 模态框 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal {
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal.modal-large {
  max-width: 680px;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-color);
  flex-shrink: 0;
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 600;
}

.close-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.close-btn:hover {
  background: var(--bg-hover);
  color: var(--color-error);
}

.modal-body {
  padding: 24px;
  overflow-y: auto;
  flex: 1;
}

.form-section {
  margin-bottom: 24px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 12px;
}

.section-header .section-title {
  margin-bottom: 0;
}

.form-group {
  margin-bottom: 16px;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.textarea {
  resize: vertical;
  min-height: 60px;
}

.btn-add {
  padding: 6px 12px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--color-primary);
  transition: all var(--transition-fast);
}

.btn-add:hover {
  background: var(--bg-hover);
  border-color: var(--color-primary);
}

.ports-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.port-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
}

.port-item .input {
  flex: 1;
  padding: 8px 12px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.checkbox-label input {
  width: 14px;
  height: 14px;
}

.btn-remove {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: var(--text-muted);
  font-size: 18px;
  transition: all var(--transition-fast);
}

.btn-remove:hover {
  color: var(--color-error);
}

.empty-ports {
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
  padding: 16px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);
}

.modal-enter-active,
.modal-leave-active {
  transition: all 0.3s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>

