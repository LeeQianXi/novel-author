/** 集中定义工作台使用的枚举值。 */
/** 封面颜色 */
export const COVER_KEYS = ['amber', 'jade', 'indigo', 'rose'] as const
/** 小说状态 */
export const PROJECT_STATUSES = ['draft', 'serializing', 'completed'] as const
/** 分卷状态 */
export const VOLUME_STATUSES = ['planned', 'writing', 'completed'] as const
/** 章节状态 */
export const CHAPTER_STATUSES = ['canon', 'draft', 'review', 'planned'] as const
/** 节点字段类型 */
export const NODE_FIELD_TYPES = ['string', 'text', 'number', 'boolean', 'date', 'enum', 'json'] as const
/** 常见图标 */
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
/** 任务状态 */
export const TASK_STATUSES = ['queued', 'running', 'blocked', 'paused', 'cancelled', 'done', 'failed'] as const
/** 供应方状态 */
export const PROVIDER_STATUSES = ['configured', 'connected', 'unconfigured'] as const
/** 供应方协议 */
export const PROVIDER_PROTOCOLS = ['openai', 'anthropic', 'ollama', 'openrouter'] as const
/** 验证规则严重性 */
export const VALIDATION_RULE_SEVERITIES = ['blocker', 'warning', 'suggestion'] as const
/** Agent 身份 */
export const AGENT_IDENTITIES = ['planner', 'worker', 'checker'] as const
/** 语义颜色 */
export const SEMANTIC_COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'error', 'neutral'] as const
/** 作品题材 */
export const PROJECT_GENRES = [
  'eastern_mystery',
  'eastern_fantasy',
  'mystery',
  'road_fantasy',
  'urban',
  'science_fiction',
  'historical'
] as const
/** 审批决定 */
export const APPROVAL_DECISIONS = ['approved', 'rejected'] as const
/** 审批状态；queued/running/blocked 属于检查队列，pending 属于用户审批队列 */
export const APPROVAL_STATUSES = ['queued', 'running', 'blocked', 'changes_requested', 'pending', 'approved', 'rejected'] as const
/** 向量 DIMENSIONS。 */
export const EMBEDDING_DIMENSIONS = 1024
/** Embedding源类型 */
export const EMBEDDING_SOURCE_TYPES = ['chapter', 'node'] as const
/** 顺序调整方位 */
export const ORDER_POSITIONS = ['before', 'after'] as const
/** 保存状态 */
export const SAVE_STATUSES = ['saved', 'pending', 'saving', 'error'] as const
