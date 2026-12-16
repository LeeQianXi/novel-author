// 领域枚举的单一数据源：类型从这些常量派生，Zod 校验与页面选项复用同一份取值。
export const COVER_KEYS = ['amber', 'jade', 'indigo', 'rose'] as const

export const SEMANTIC_COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'error', 'neutral'] as const

export const PROJECT_STATUSES = ['draft', 'serializing', 'completed'] as const

export const PROJECT_GENRES = ['东方悬疑', '东方奇幻', '悬疑推理', '公路奇幻', '都市', '科幻', '历史'] as const

export const VOLUME_STATUSES = ['planned', 'writing', 'completed'] as const

export const CHAPTER_STATUSES = ['canon', 'draft', 'review', 'planned'] as const

export const NODE_FIELD_TYPES = ['string', 'text', 'number', 'boolean', 'date', 'enum', 'json'] as const

export const NODE_TYPE_ICONS = [
  'i-lucide-user-round',
  'i-lucide-globe-2',
  'i-lucide-layers',
  'i-lucide-zap',
  'i-lucide-book-open',
  'i-lucide-map',
  'i-lucide-target',
  'i-lucide-sparkles',
  'i-lucide-map-pin',
  'i-lucide-route',
  'i-lucide-building-2',
  'i-lucide-package',
  'i-lucide-shapes'
] as const

export const APPROVAL_KINDS = ['setting_change', 'chapter_submit', 'new_node', 'state_extraction'] as const

export const APPROVAL_RISKS = ['low', 'medium', 'high'] as const

export const APPROVAL_DECISIONS = ['approved', 'rejected'] as const

export const APPROVAL_STATUSES = ['pending', ...APPROVAL_DECISIONS] as const

export const TASK_STATUSES = ['queued', 'running', 'blocked', 'done', 'failed'] as const

export const PROVIDER_STATUSES = ['connected', 'configured', 'unconfigured'] as const

export const PROVIDER_PROTOCOLS = ['openai', 'anthropic', 'ollama', 'openrouter'] as const

export const VALIDATION_RULE_SEVERITIES = ['blocker', 'warning', 'suggestion'] as const

export const EMBEDDING_ROLE = '向量化' as const

export const ROLE_NAMES = ['规划 / 主编', '作者', '连续性审校', '状态抽取', '风格编辑', '设定 / 节点管理', EMBEDDING_ROLE] as const

export const EMBEDDING_DIMENSIONS = 1024

export const EMBEDDING_SOURCE_TYPES = ['chapter', 'node'] as const

export const CHAPTER_ORDER_POSITIONS = ['before', 'after'] as const

export const CHAPTER_SAVE_STATUSES = ['saved', 'pending', 'saving', 'error'] as const

export const CHAPTER_CONTEXT_LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4', '摘要'] as const

export const ASSERTION_STATES = ['强制断言', '可选细节', '提议 · 待确认'] as const

export const ISSUE_SEVERITIES = ['警告', '建议', '通过'] as const
