<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useLLMStore } from '@/stores/llm'
import { useErrorModal } from '@/composables/useErrorModal'
import type { LLMConfig } from '@/types'

const llmStore = useLLMStore()
const { showError, showConfirm } = useErrorModal()

const showModal = ref(false)
const editingLLM = ref<LLMConfig | null>(null)
const searchQuery = ref('')
const submitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

// 表单数据
const formData = ref({
  name: '',
  provider: 'openai' as LLMConfig['provider'],
  model: '',
  apiKey: '',
  baseUrl: '',
  maxTokens: 4096,
  temperature: 0.7,
  topP: 1
})

// 页面加载时获取数据
onMounted(async () => {
  try {
    await Promise.all([
      llmStore.fetchList(),
      llmStore.fetchProviders() // 从API获取提供商列表
    ])
  } catch (e) {
    console.error('获取数据失败', e)
  }
})

const filteredLLMs = computed(() => {
  if (!searchQuery.value) return llmStore.llmConfigs
  const query = searchQuery.value.toLowerCase()
  return llmStore.llmConfigs.filter(llm => 
    llm.name.toLowerCase().includes(query) ||
    llm.model.toLowerCase().includes(query) ||
    llm.provider.toLowerCase().includes(query)
  )
})

const currentModels = computed(() => {
  return llmStore.getProviderModels(formData.value.provider)
})

const openModal = (llm?: LLMConfig) => {
  if (llm) {
    editingLLM.value = llm
    formData.value = {
      name: llm.name,
      provider: llm.provider,
      model: llm.model,
      apiKey: llm.apiKey || '',
      baseUrl: llm.baseUrl || '',
      maxTokens: llm.maxTokens,
      temperature: llm.temperature,
      topP: llm.topP
    }
  } else {
    editingLLM.value = null
    formData.value = {
      name: '',
      provider: 'openai',
      model: '',
      apiKey: '',
      baseUrl: '',
      maxTokens: 4096,
      temperature: 0.7,
      topP: 1
    }
  }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingLLM.value = null
  errorMessage.value = ''
  successMessage.value = ''
}

const handleSubmit = async () => {
  // 重置消息
  errorMessage.value = ''
  successMessage.value = ''
  
  // 基本验证
  if (!formData.value.name || !formData.value.name.trim()) {
    errorMessage.value = '请输入配置名称'
    return
  }
  
  if (!formData.value.model || !formData.value.model.trim()) {
    errorMessage.value = '请输入模型名称'
    return
  }
  
  submitting.value = true
  try {
    if (editingLLM.value) {
      await llmStore.updateLLM(editingLLM.value.id, formData.value)
      successMessage.value = '更新成功！'
    } else {
      await llmStore.addLLM(formData.value)
      successMessage.value = '创建成功！'
    }
    
    // 延迟关闭模态框，让用户看到成功消息
    setTimeout(() => {
      closeModal()
    }, 1000)
  } catch (e: any) {
    // 优先使用userMessage（来自API拦截器），然后是message，最后是默认消息
    errorMessage.value = e.userMessage || e.message || e.response?.data?.message || '保存失败，请重试'
    console.error('保存失败', e)
  } finally {
    submitting.value = false
  }
}

const handleDelete = async (id: string) => {
  const confirmed = await showConfirm('确定要删除这个LLM配置吗？', {
    title: '删除LLM配置',
    type: 'danger',
    confirmText: '删除'
  })
  if (!confirmed) return
  
  try {
    await llmStore.deleteLLM(id)
  } catch (e: any) {
    console.error('删除失败', e)
    const errorMsg = e.userMessage || e.message || e.response?.data?.message || '删除失败，请重试'
    showError(errorMsg, '删除失败')
  }
}

// 导出单个LLM配置
const handleExport = (llm: LLMConfig) => {
  try {
    const exportData = {
      name: llm.name,
      provider: llm.provider,
      model: llm.model,
      apiKey: llm.apiKey,
      baseUrl: llm.baseUrl,
      maxTokens: llm.maxTokens,
      temperature: llm.temperature,
      topP: llm.topP
    }
    const jsonStr = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${llm.name.replace(/\s+/g, '_')}_llm_config.json`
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
    const exportData = filteredLLMs.value.map(llm => ({
      name: llm.name,
      provider: llm.provider,
      model: llm.model,
      apiKey: llm.apiKey,
      baseUrl: llm.baseUrl,
      maxTokens: llm.maxTokens,
      temperature: llm.temperature,
      topP: llm.topP
    }))
    const jsonStr = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `llm_configs_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error: any) {
    console.error('导出失败:', error)
    showError('导出失败，请重试', '导出失败')
  }
}

const getProviderIcon = (provider: string) => {
  const icons: Record<string, string> = {
    openai: '🤖',
    anthropic: '🧠',
    azure: '☁️',
    ollama: '🦙',
    local: '💻',
    custom: '⚙️'
  }
  return icons[provider] || '🔮'
}
</script>

<template>
  <div class="llm-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <p class="page-desc">管理您的大语言模型配置，支持多种提供商</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary" @click="handleExportAll" :disabled="filteredLLMs.length === 0">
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
          新建LLM配置
        </button>
      </div>
    </div>

    <!-- 搜索和筛选 -->
    <div class="toolbar">
      <div class="search-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
          <circle cx="11" cy="11" r="8"/>
          <path d="M21 21l-4.35-4.35"/>
        </svg>
        <input 
          v-model="searchQuery"
          type="text" 
          placeholder="搜索LLM配置..." 
          class="search-input"
        />
      </div>
      <div class="filter-tags">
        <button 
          v-for="provider in llmStore.providers" 
          :key="provider.id"
          class="filter-tag"
        >
          {{ provider.icon }} {{ provider.name }}
        </button>
      </div>
    </div>

    <!-- LLM列表 -->
    <div class="llm-grid">
      <div 
        v-for="llm in filteredLLMs" 
        :key="llm.id"
        class="llm-card"
      >
        <div class="card-header">
          <div class="provider-badge">
            {{ getProviderIcon(llm.provider) }}
          </div>
          <div class="card-actions">
            <button class="icon-btn" @click.stop="handleExport(llm)" title="导出">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </button>
            <button class="icon-btn" @click="openModal(llm)" title="编辑">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="icon-btn danger" @click="handleDelete(llm.id)" title="删除">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
        
        <h3 class="llm-name">{{ llm.name }}</h3>
        <p class="llm-model">{{ llm.model }}</p>
        
        <div class="llm-params">
          <div class="param">
            <span class="param-label">Temperature</span>
            <span class="param-value">{{ llm.temperature }}</span>
          </div>
          <div class="param">
            <span class="param-label">Max Tokens</span>
            <span class="param-value">{{ llm.maxTokens }}</span>
          </div>
          <div class="param">
            <span class="param-label">Top P</span>
            <span class="param-value">{{ llm.topP }}</span>
          </div>
        </div>
        
        <div class="card-footer">
          <span class="provider-name">{{ llm.provider.toUpperCase() }}</span>
          <span class="update-time">{{ new Date(llm.updatedAt).toLocaleDateString() }}</span>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="filteredLLMs.length === 0" class="empty-state">
        <div class="empty-icon">🔍</div>
        <p>没有找到匹配的LLM配置</p>
        <button class="btn btn-secondary" @click="openModal()">创建新配置</button>
      </div>
    </div>

    <!-- 模态框 -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal">
            <div class="modal-header">
              <h3>{{ editingLLM ? '编辑LLM配置' : '新建LLM配置' }}</h3>
              <button class="close-btn" @click="closeModal">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            
            <form class="modal-body" @submit.prevent="handleSubmit">
              <!-- 错误提示 -->
              <div v-if="errorMessage" class="alert alert-error">
                {{ errorMessage }}
              </div>
              
              <!-- 成功提示 -->
              <div v-if="successMessage" class="alert alert-success">
                {{ successMessage }}
              </div>
              
              <div class="form-group">
                <label class="label">配置名称</label>
                <input v-model="formData.name" type="text" class="input" placeholder="例如：GPT-4 生产环境" required />
              </div>
              
              <div class="form-row">
                <div class="form-group">
                  <label class="label">提供商</label>
                  <select v-model="formData.provider" class="input" @change="formData.model = ''">
                    <option v-for="p in llmStore.providers" :key="p.id" :value="p.id">
                      {{ p.icon }} {{ p.name }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="label">模型</label>
                  <input 
                    v-model="formData.model" 
                    type="text" 
                    class="input" 
                    :list="`model-list-${formData.provider}`"
                    :placeholder="currentModels.length > 0 ? '选择或输入模型名称' : '输入模型名称（如：qwen3-coder:30b）'" 
                    required 
                  />
                  <datalist v-if="currentModels.length > 0" :id="`model-list-${formData.provider}`">
                    <option v-for="model in currentModels" :key="model" :value="model">
                      {{ model }}
                    </option>
                  </datalist>
                </div>
              </div>
              
              <div class="form-group">
                <label class="label">API Key</label>
                <input v-model="formData.apiKey" type="password" class="input" placeholder="sk-..." />
              </div>
              
              <div class="form-group">
                <label class="label">Base URL（可选）</label>
                <input v-model="formData.baseUrl" type="text" class="input" placeholder="https://api.openai.com/v1" />
              </div>
              
              <div class="form-row triple">
                <div class="form-group">
                  <label class="label">Temperature</label>
                  <input v-model.number="formData.temperature" type="number" class="input" min="0" max="2" step="0.1" />
                </div>
                <div class="form-group">
                  <label class="label">Max Tokens</label>
                  <input v-model.number="formData.maxTokens" type="number" class="input" min="1" max="128000" />
                </div>
                <div class="form-group">
                  <label class="label">Top P</label>
                  <input v-model.number="formData.topP" type="number" class="input" min="0" max="1" step="0.1" />
                </div>
              </div>
              
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" @click="closeModal" :disabled="submitting">取消</button>
                <button type="submit" class="btn btn-primary" :disabled="submitting">
                  {{ submitting ? '保存中...' : (editingLLM ? '保存修改' : '创建配置') }}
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
.llm-page {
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
  align-items: center;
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
  flex: 1;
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

.search-input::placeholder {
  color: var(--text-muted);
}

.filter-tags {
  display: flex;
  gap: 8px;
}

.filter-tag {
  padding: 8px 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.filter-tag:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.llm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.llm-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 20px;
  transition: all var(--transition-normal);
}

.llm-card:hover {
  border-color: var(--color-primary);
  transform: translateY(-2px);
  box-shadow: var(--shadow-glow);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.provider-badge {
  width: 44px;
  height: 44px;
  background: var(--bg-elevated);
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.card-actions {
  display: flex;
  gap: 8px;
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

.llm-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.llm-model {
  font-size: 13px;
  color: var(--color-primary);
  font-family: var(--font-mono);
  margin-bottom: 16px;
}

.llm-params {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  margin-bottom: 16px;
}

.param {
  text-align: center;
}

.param-label {
  display: block;
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.param-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  font-family: var(--font-mono);
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.provider-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  letter-spacing: 1px;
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

/* 模态框样式 */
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
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-color);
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
}

.form-group {
  margin-bottom: 16px;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.form-row.triple {
  grid-template-columns: repeat(3, 1fr);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);
}

/* 模态框动画 */
.modal-enter-active,
.modal-leave-active {
  transition: all 0.3s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .modal,
.modal-leave-to .modal {
  transform: scale(0.95);
}

/* 提示消息样式 */
.alert {
  padding: 12px 16px;
  border-radius: var(--radius-md);
  margin-bottom: 16px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.alert-error {
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #ef4444;
}

.alert-success {
  background: rgba(34, 197, 94, 0.1);
  border: 1px solid rgba(34, 197, 94, 0.3);
  color: #22c55e;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>


