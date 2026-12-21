/** 集中定义工作台使用的闭合枚举；只有取值可穷举的集合才放在这里。 */

/** 封面颜色 */
export const NOVEL_COVERS = ['amber', 'jade', 'indigo', 'rose'] as const
export type NovelCover = typeof NOVEL_COVERS[number]

/** 小说状态 */
export const NOVEL_STATUSES = ['draft', 'serializing', 'completed'] as const
export type NovelStatus = typeof NOVEL_STATUSES[number]

/** 分卷状态 */
export const VOLUME_STATUSES = ['planned', 'writing', 'completed'] as const
export type VolumeStatus = typeof VOLUME_STATUSES[number]

/** 章节状态 */
export const CHAPTER_STATUSES = ['canon', 'draft', 'review', 'planned'] as const
export type ChapterStatus = typeof CHAPTER_STATUSES[number]

/** 节点字段类型 */
export const NODE_FIELD_TYPES = ['string', 'text', 'number', 'boolean', 'date', 'enum', 'json'] as const
export type NodeFieldType = typeof NODE_FIELD_TYPES[number]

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
export type NodeTypeIcon = typeof NODE_TYPE_ICONS[number]

/** 任务状态 */
export const TASK_STATUSES = ['queued', 'running', 'blocked', 'paused', 'cancelled', 'done', 'failed'] as const
export type TaskStatus = typeof TASK_STATUSES[number]

/** 供应方状态 */
export const PROVIDER_STATUSES = ['connected', 'configured', 'unconfigured'] as const
export type ProviderStatus = typeof PROVIDER_STATUSES[number]

/** 供应方协议 */
export const PROVIDER_PROTOCOLS = ['openai', 'anthropic', 'ollama', 'openrouter'] as const
export type ProviderProtocol = typeof PROVIDER_PROTOCOLS[number]

/** 验证规则严重性 */
export const VALIDATION_RULE_SEVERITIES = ['blocker', 'warning', 'suggestion'] as const
export type ValidationRuleSeverity = typeof VALIDATION_RULE_SEVERITIES[number]

/** Agent 身份 */
export const AGENT_IDENTITIES = ['planner', 'worker', 'checker'] as const
export type AgentIdentity = typeof AGENT_IDENTITIES[number]

/** 语义颜色 */
export const SEMANTIC_COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'error', 'neutral'] as const
export type SemanticColor = typeof SEMANTIC_COLORS[number]

/** 审批类型；仅章节文本提交需要审批 */
export const APPROVAL_KINDS = ['chapter_submit'] as const
export type ApprovalKind = typeof APPROVAL_KINDS[number]

/** 审批风险 */
export const APPROVAL_RISKS = ['low', 'medium', 'high'] as const
export type ApprovalRisk = typeof APPROVAL_RISKS[number]

/** 审批决定 */
export const APPROVAL_DECISIONS = ['approved', 'rejected'] as const
export type ApprovalDecision = typeof APPROVAL_DECISIONS[number]

/** 审批状态；queued/running/blocked 属于检查队列，pending 属于用户审批队列 */
export const APPROVAL_STATUSES = ['queued', 'running', 'blocked', 'changes_requested', 'pending', 'approved', 'rejected'] as const
export type ApprovalStatus = typeof APPROVAL_STATUSES[number]

/** Embedding 来源类型 */
export const EMBEDDING_SOURCE_TYPES = ['chapter', 'node'] as const
export type EmbeddingSourceType = typeof EMBEDDING_SOURCE_TYPES[number]

/** 顺序调整方位 */
export const ORDER_POSITIONS = ['before', 'after'] as const
export type OrderPosition = typeof ORDER_POSITIONS[number]

/** 保存状态 */
export const SAVE_STATUSES = ['saved', 'pending', 'saving', 'error'] as const
export type SaveStatus = typeof SAVE_STATUSES[number]

/** 工具集分组 */
export const TOOLSET_KEYS = [
  'goal_planning',
  'task_workflow',
  'approval_review',
  'novel_read',
  'node_write',
  'node_type_write',
  'novel_search'
] as const
export type ToolsetKey = typeof TOOLSET_KEYS[number]
