<template>
  <div class="agent-list">
    <div class="page-header">
      <h1>Agent管理</h1>
      <button class="btn btn-primary" @click="openCreateModal">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        新建Agent
      </button>
    </div>

    <div class="agent-grid">
      <div 
        v-for="agent in agents" 
        :key="agent.id"
        class="agent-card"
        @click="editAgent(agent.id)"
      >
        <div class="card-header">
          <h3>{{ agent.name }}</h3>
          <span class="status-badge" :class="agent.status">
            {{ agent.status === 'active' ? '运行中' : agent.status === 'draft' ? '草稿' : '已归档' }}
          </span>
        </div>
        <p class="description">{{ agent.description || '暂无描述' }}</p>
        <div class="card-footer">
          <div class="stats">
            <span>{{ agent.nodes?.length || 0 }} 个节点</span>
            <span>{{ agent.edges?.length || 0 }} 条连接</span>
          </div>
          <div class="actions">
            <button class="icon-btn" @click.stop="editAgent(agent.id)" title="编辑">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="icon-btn danger" @click.stop="handleDelete(agent.id)" title="删除">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 创建/编辑模态框 -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-container">
        <div class="modal-header">
          <h3>{{ editingAgent ? '编辑Agent' : '新建Agent' }}</h3>
          <button class="modal-close" @click="closeModal">×</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>名称</label>
            <input v-model="formData.name" type="text" class="input" placeholder="请输入Agent名称" />
          </div>
          <div class="form-group">
            <label>描述</label>
            <textarea v-model="formData.description" class="input textarea" placeholder="请输入Agent描述" rows="3"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="closeModal">取消</button>
          <button class="btn btn-primary" @click="handleSubmit">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAgentStore } from '@/stores/agent'
import { useErrorModal } from '@/composables/useErrorModal'

const router = useRouter()
const agentStore = useAgentStore()
const { showError, showInfo, showConfirm } = useErrorModal()

const agents = computed(() => agentStore.agents)
const showModal = ref(false)
const editingAgent = ref<any>(null)

const formData = ref({
  name: '',
  description: '',
  parameters: [] as Array<{
    name: string
    type: 'string' | 'number' | 'boolean' | 'json' | 'object'
    description: string
    required: boolean
    default: string
    placeholder: string
  }>
})

onMounted(async () => {
  try {
    await agentStore.fetchList()
  } catch (e) {
    console.error('获取Agent列表失败', e)
  }
})

const openCreateModal = () => {
  editingAgent.value = null
  formData.value = { 
    name: '', 
    description: '',
    parameters: []
  }
  showModal.value = true
}

const editAgent = (id: string) => {
  router.push(`/agents/${id}/edit`)
}

const closeModal = () => {
  showModal.value = false
  editingAgent.value = null
  formData.value = { 
    name: '', 
    description: '',
    parameters: []
  }
}

// 添加参数
const addParameter = () => {
  formData.value.parameters.push({
    name: '',
    type: 'string',
    description: '',
    required: false,
    default: '',
    placeholder: ''
  })
}

// 删除参数
const removeParameter = (index: number) => {
  formData.value.parameters.splice(index, 1)
}

const handleSubmit = async () => {
  if (!formData.value.name.trim()) {
    showError('请输入Agent名称', '验证失败')
    return
  }

  try {
    if (editingAgent.value) {
      await agentStore.updateAgent(editingAgent.value.id, formData.value)
      showInfo('更新成功', '成功')
    } else {
      await agentStore.createAgent(formData.value)
      showInfo('创建成功', '成功')
    }
    closeModal()
    await agentStore.fetchList()
  } catch (e: any) {
    const errorMsg = e.userMessage || e.message || '操作失败，请重试'
    showError(errorMsg, '操作失败')
  }
}

const handleDelete = async (id: string) => {
  const confirmed = await showConfirm('确定要删除这个Agent吗？', {
    title: '删除Agent',
    type: 'danger'
  })

  if (!confirmed) return

  try {
    await agentStore.deleteAgent(id)
    showInfo('删除成功', '成功')
    await agentStore.fetchList()
  } catch (e: any) {
    const errorMsg = e.userMessage || e.message || '删除失败，请重试'
    showError(errorMsg, '删除失败')
  }
}
</script>

<style scoped>
.agent-list {
  padding: 0;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-header h1 {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-primary, #ffffff);
  margin: 0;
}

.agent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
}

.agent-card {
  background: var(--bg-elevated, #1a2332);
  border: 1px solid var(--border-color, #2a3441);
  border-radius: 8px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.2s;
}

.agent-card:hover {
  border-color: var(--color-primary, #00d9ff);
  box-shadow: 0 4px 12px rgba(0, 217, 255, 0.2);
  transform: translateY(-2px);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.card-header h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #ffffff);
  margin: 0;
  flex: 1;
}

.status-badge {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.status-badge.active {
  background: rgba(0, 230, 118, 0.2);
  color: #00e676;
}

.status-badge.draft {
  background: rgba(255, 193, 7, 0.2);
  color: #ffc107;
}

.status-badge.archived {
  background: rgba(158, 158, 158, 0.2);
  color: #9e9e9e;
}

.description {
  font-size: 14px;
  color: var(--text-secondary, #8b949e);
  margin: 0 0 16px 0;
  line-height: 1.5;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stats {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-muted, #6b7280);
}

.actions {
  display: flex;
  gap: 8px;
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--border-color, #2a3441);
  border-radius: 4px;
  color: var(--text-secondary, #8b949e);
  cursor: pointer;
  transition: all 0.2s;
}

.icon-btn:hover {
  background: var(--bg-hover, #252e3d);
  border-color: var(--color-primary, #00d9ff);
  color: var(--color-primary, #00d9ff);
}

.icon-btn.danger:hover {
  border-color: #ff5252;
  color: #ff5252;
}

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
}

.modal-container {
  background: var(--bg-dark, #0e1419);
  border: 1px solid var(--border-color, #1a2332);
  border-radius: 8px;
  min-width: 500px;
  max-width: 600px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid var(--border-color, #1a2332);
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary, #ffffff);
  margin: 0;
}

.modal-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: var(--text-secondary, #8b949e);
  cursor: pointer;
  font-size: 24px;
  line-height: 1;
}

.modal-close:hover {
  color: var(--text-primary, #ffffff);
}

.modal-body {
  padding: 20px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary, #ffffff);
  margin-bottom: 8px;
}

.input {
  width: 100%;
  padding: 10px 12px;
  background: var(--bg-elevated, #1a2332);
  border: 1px solid var(--border-color, #2a3441);
  border-radius: 4px;
  color: var(--text-primary, #ffffff);
  font-size: 14px;
}

.input:focus {
  outline: none;
  border-color: var(--color-primary, #00d9ff);
}

.textarea {
  resize: vertical;
  min-height: 80px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px;
  border-top: 1px solid var(--border-color, #1a2332);
}

.btn {
  padding: 10px 20px;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-primary {
  background: var(--color-primary, #00d9ff);
  color: #000;
}

.btn-primary:hover {
  background: #00c4e6;
}

.btn-secondary {
  background: var(--bg-elevated, #1a2332);
  color: var(--text-primary, #ffffff);
  border: 1px solid var(--border-color, #2a3441);
}

.btn-secondary:hover {
  background: var(--bg-hover, #252e3d);
}

/* 参数配置样式 */
.form-group-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.btn-icon-small {
  padding: 4px 8px;
  background: transparent;
  border: 1px solid var(--border-color, #2a3441);
  border-radius: 4px;
  color: var(--text-secondary, #8b949e);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-icon-small:hover {
  border-color: var(--color-primary, #00d9ff);
  color: var(--color-primary, #00d9ff);
}

.btn-icon-small.danger:hover {
  border-color: var(--color-error, #ff5252);
  color: var(--color-error, #ff5252);
}

.empty-params {
  padding: 20px;
  text-align: center;
  color: var(--text-muted, #6b7280);
  font-size: 13px;
  background: var(--bg-dark, #0e1419);
  border-radius: 6px;
  border: 1px dashed var(--border-color, #2a3441);
}

.parameters-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.parameter-item {
  padding: 16px;
  background: var(--bg-dark, #0e1419);
  border: 1px solid var(--border-color, #2a3441);
  border-radius: 6px;
}

.parameter-row {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
  align-items: flex-end;
}

.parameter-row:last-child {
  margin-bottom: 0;
}

.parameter-field {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.parameter-field.full-width {
  flex: 1 1 100%;
}

.parameter-field label {
  font-size: 12px;
  color: var(--text-secondary, #8b949e);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}

.input-small {
  padding: 6px 10px;
  font-size: 13px;
}

.checkbox {
  width: 16px;
  height: 16px;
  cursor: pointer;
}
</style>

