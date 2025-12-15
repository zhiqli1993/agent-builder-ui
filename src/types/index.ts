// LLM相关类型
export interface LLMConfig {
  id: string
  name: string
  provider: 'openai' | 'anthropic' | 'azure' | 'ollama' | 'local' | 'custom'
  model: string
  apiKey?: string
  baseUrl?: string
  maxTokens: number
  temperature: number
  topP: number
  createdAt: string
  updatedAt: string
}

export type LLMProvider = {
  id: string
  name: string
  models: string[]
  icon: string
}

// Node相关类型
export type NodeType = 
  | 'input' 
  | 'output' 
  | 'llm' 
  | 'prompt' 
  | 'condition' 
  | 'loop' 
  | 'tool' 
  | 'memory' 
  | 'retriever'
  | 'custom'

export interface NodeConfig {
  id: string
  name: string
  type: NodeType
  description: string
  icon?: string
  color?: string
  inputs: NodePort[]
  outputs: NodePort[]
  parameters: NodeParameter[]
  code?: string
  createdAt: string
  updatedAt: string
}

export interface NodePort {
  id: string
  name: string
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'any'
  required?: boolean
}

export interface NodeParameter {
  id: string
  name: string
  type: 'string' | 'number' | 'boolean' | 'select' | 'textarea' | 'json'
  label: string
  defaultValue?: any
  options?: { label: string; value: any }[]
  required?: boolean
  placeholder?: string
}

// Agent相关类型
export interface AgentConfig {
  id: string
  name: string
  description: string
  version: string
  status: 'draft' | 'active' | 'archived'
  nodes: AgentNode[]
  edges: AgentEdge[]
  flowData?: string // 压缩的节点和边数据（JSON字符串）
  parameters?: AgentParameter[] // Agent级别的参数配置
  llmId?: string
  createdAt: string
  updatedAt: string
}

// Agent参数定义
export interface AgentParameter {
  name: string
  type: 'string' | 'number' | 'boolean' | 'json' | 'object'
  description?: string
  required?: boolean
  default?: any
  placeholder?: string
}

export interface AgentNode {
  id: string
  nodeConfigId: string
  type: NodeType
  label: string
  position: { x: number; y: number }
  data: Record<string, any>
}

export interface ParameterMapping {
  sourceField: string  // 源节点输出字段
  targetField: string  // 目标节点输入字段
}

export interface AgentEdge {
  id: string
  source: string
  sourceHandle?: string
  target: string
  targetHandle?: string
  type?: string
  label?: string
  animated?: boolean
  mappings?: ParameterMapping[]  // 参数映射配置
}

// 通用类型
export interface SelectOption {
  label: string
  value: string | number
}


