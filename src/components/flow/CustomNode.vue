<template>
  <div 
    class="custom-node" 
    :class="{ selected: selected }"
    :style="{ '--node-color': nodeColor }"
  >
    <div class="node-header">
      <div class="node-icon" :style="{ background: nodeColor }">
        {{ nodeIcon }}
      </div>
      <div class="node-info">
        <div class="node-label">{{ label }}</div>
        <div class="node-type">{{ nodeTypeName }}</div>
      </div>
    </div>
    
    <!-- 输入连接点（如果有输入参数，在左侧居中显示一个连接点） -->
    <Handle
      v-if="inputs && inputs.length > 0"
      id="input"
      type="target"
      :position="Position.Left"
      class="node-handle input-handle"
    />
    
    <!-- 输出连接点（如果有输出参数，在右侧居中显示一个连接点） -->
    <Handle
      v-if="outputs && outputs.length > 0"
      id="output"
      type="source"
      :position="Position.Right"
      class="node-handle output-handle"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position, useNode } from '@vue-flow/core'
import { useNodeStore } from '@/stores/node'

const nodeStore = useNodeStore()

const { node } = useNode()
const selected = computed(() => node.selected || false)

const label = computed(() => node.data?.label || '未命名节点')
const nodeType = computed(() => node.data?.nodeType || 'custom')
const inputs = computed(() => node.data?.inputs || [])
const outputs = computed(() => node.data?.outputs || [])

const nodeTypeConfig = computed(() => {
  try {
    return nodeStore.getNodeTypeConfig(nodeType.value) || null
  } catch (e) {
    console.error('获取节点类型配置失败:', e)
    return null
  }
})

const nodeColor = computed(() => nodeTypeConfig.value?.color || '#666')
const nodeIcon = computed(() => nodeTypeConfig.value?.icon || '⚡')
const nodeTypeName = computed(() => nodeTypeConfig.value?.name || '自定义')

</script>

<style scoped>
.custom-node {
  background: var(--bg-dark, #0e1419);
  border: 2px solid var(--border-color, #1a2332);
  border-radius: 8px;
  min-width: 150px;
  min-height: 48px;
  padding: 12px;
  transition: all 0.2s;
  position: relative;
  box-sizing: border-box;
}

.custom-node:hover {
  border-color: var(--node-color, #00d9ff);
  box-shadow: 0 0 12px rgba(0, 217, 255, 0.3);
}

.custom-node.selected {
  border-color: var(--node-color, #00d9ff);
  box-shadow: 0 0 16px rgba(0, 217, 255, 0.5);
  background: rgba(0, 217, 255, 0.05);
}

.node-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.node-icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
  background: var(--node-color, #666);
}

.node-info {
  flex: 1;
  min-width: 0;
}

.node-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #ffffff);
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-type {
  font-size: 11px;
  color: var(--text-muted, #8b949e);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-handle {
  width: 12px;
  height: 12px;
  background: var(--node-color, #00d9ff);
  border: 2px solid var(--bg-dark, #0e1419);
  border-radius: 50%;
  transition: all 0.2s;
  pointer-events: all;
  cursor: crosshair;
  position: absolute;
}

.node-handle:hover {
  transform: scale(1.3);
  box-shadow: 0 0 8px var(--node-color, #00d9ff);
  border-color: var(--node-color, #00d9ff);
}

.input-handle {
  left: -6px;
  top: 50%;
  transform: translateY(-50%);
}

.input-handle:hover {
  transform: translateY(-50%) scale(1.3);
}

.output-handle {
  right: -6px;
  top: 50%;
  transform: translateY(-50%);
}

.output-handle:hover {
  transform: translateY(-50%) scale(1.3);
}
</style>

