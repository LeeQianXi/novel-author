/** 定义小说工作台的数据类型或展示映射。 */
import type {
  ORDER_POSITIONS,
  SAVE_STATUSES,
  CHAPTER_STATUSES,
  COVER_KEYS,
  EMBEDDING_SOURCE_TYPES,
  NODE_FIELD_TYPES,
  NODE_TYPE_ICONS,
  PROJECT_STATUSES,
  PROVIDER_PROTOCOLS,
  PROVIDER_STATUSES,
  AGENT_IDENTITIES,
  APPROVAL_DECISIONS,
  APPROVAL_STATUSES,
  PROJECT_GENRES,
  SEMANTIC_COLORS,
  TASK_STATUSES,
  VALIDATION_RULE_SEVERITIES,
  VOLUME_STATUSES
} from './enums'
/** 封面颜色 */
export type CoverKey = typeof COVER_KEYS[number]
/** 小说状态 */
export type ProjectStatus = typeof PROJECT_STATUSES[number]
/** 分卷状态 */
export type VolumeStatus = typeof VOLUME_STATUSES[number]
/** 章节状态 */
export type ChapterStatus = typeof CHAPTER_STATUSES[number]
/** 验证规则严重性 */
export type ValidationRuleSeverity = typeof VALIDATION_RULE_SEVERITIES[number]
/** 节点字段类型 */
export type NodeFieldType = typeof NODE_FIELD_TYPES[number]
/** 常见图标 */
export type NodeTypeIcon = typeof NODE_TYPE_ICONS[number]
/** 任务状态；目标队列复用同一组状态 */
export type TaskStatus = typeof TASK_STATUSES[number]
/** 工单队列状态 */
export type GoalStatus = TaskStatus
/** 供应方状态 */
export type ProviderStatus = typeof PROVIDER_STATUSES[number]
/** 供应方协议 */
export type ProviderProtocol = typeof PROVIDER_PROTOCOLS[number]
/** Embedding源类型 */
export type EmbeddingSourceType = typeof EMBEDDING_SOURCE_TYPES[number]
/** Agent 身份 */
export type AgentIdentity = typeof AGENT_IDENTITIES[number]
/** 语义颜色 */
export type SemanticColor = typeof SEMANTIC_COLORS[number]
/** 作品题材 */
export type ProjectGenre = typeof PROJECT_GENRES[number]
/** 审批决定 */
export type ApprovalDecision = typeof APPROVAL_DECISIONS[number]
/** 审批种类 */
export type ApprovalKind = 'setting_change' | 'chapter_submit' | 'new_node' | 'state_extraction'
/** 审批风险 */
export type ApprovalRisk = 'low' | 'medium' | 'high'
/** 审批状态 */
export type ApprovalStatus = typeof APPROVAL_STATUSES[number]
/** 章节上下文层级 */
export type ChapterContextLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'summary'
/** 章节断言状态 */
export type ChapterAssertionState = 'asserted' | 'optional' | 'proposed'
/** 章节问题严重度 */
export type ChapterIssueSeverity = 'warning' | 'suggestion' | 'pass'
/** 顺序调整方位 */
export type OrderPosition = typeof ORDER_POSITIONS[number]
/** 保存状态 */
export type SaveStatus = typeof SAVE_STATUSES[number]
/** 小说 */
export interface Project {
  /** 小说id */
  id: string
  /** 标题 */
  title: string
  /** 题材 */
  genre: string
  /** 前情提要 */
  premise: string
  /** 状态 */
  status: ProjectStatus
  /** 封面 */
  cover: CoverKey
  /** 字数 */
  wordCount: number
  /** 总章节数 */
  chapterCount: number
  /** 上次更新 */
  updatedAt: Date
  /** 分卷 */
  volumes: Volume[]
}
/** 分卷 */
export interface Volume {
  /** 分卷id */
  id: string
  /** 标题 */
  title: string
  /** 描述 */
  description: string | null
  /** 分卷状态 */
  status: VolumeStatus
  /** 运行态卷排序，对应数据库 volume.sort_order，使用 1024 间隔插入。 */
  sortOrder: number
}
/** 章节 */
export interface Chapter {
  /** 章节id */
  id: string
  /** 项目ID */
  projectId: string
  /** 标题 */
  title: string
  /** 章节状态 */
  status: ChapterStatus
  /** 章节字数 */
  words: number
  /** 上次更改日期 */
  updatedAt: Date
  /** 章节总结 */
  summary: string
  /** 章节内容 */
  content: string
  /** 运行态卷内排序，对应数据库 chapter_volume.sort_order。 */
  sortOrder: number
}
/** 章节分页 */
export interface ChapterPage {
  /** 章节列表 */
  items: ChapterSummary[]
  /** 总数 */
  total: number
  /** 页码 */
  page: number
  /** 每页数量 */
  pageSize: number
}

/** 章节预览 */
export type ChapterSummary = Omit<Chapter, 'content'>
/** 分页 */
export type SplitPage<T> = {
  /** 总数。 */
  total: number
  /** 页码。 */
  page: number
  /** 页码大小。 */
  pageSize: number
  /** 条目列表。 */
  items: T[]
}

/** 章节 分卷 数量的数据结构。 */
export interface ChapterVolumeCount {
  /** 分卷ID。 */
  volumeId: string
  /** 数量。 */
  count: number
}

/** 章节 Stats的数据结构。 */
export interface ChapterStats {
  /** 总数。 */
  total: number
  /** 分卷列表。 */
  volumes: ChapterVolumeCount[]
}

/** 章节 节点 关系的数据结构。 */
export interface ChapterNodeRelation {
  /** 节点ID。 */
  nodeId: string
  /** 关系。 */
  relation: string
  /** 备注。 */
  note: string
}

/** 章节 关系集合的数据结构。 */
export interface ChapterRelations {
  /** 章节ID。 */
  chapterId: string
  /** 节点关联关系。 */
  nodeRelations: ChapterNodeRelation[]
  /** 手动选择的前文章节；紧邻上一章按章节顺序派生，不写入此字段。 */
  previousChapterIds: string[]
  /** 规则关联关系。 */
  ruleRelations: ChapterRuleRelation[]
}

/** 章节 规则 关系的数据结构。 */
export interface ChapterRuleRelation {
  /** 规则ID。 */
  ruleId: string
  /** 是否启用。 */
  enabled: boolean
}

/** 章节 前文 Candidate的数据结构。 */
export interface ChapterPreviousCandidate {
  /** ID。 */
  id: string
  /** 标题。 */
  title: string
  /** 分卷。 */
  volume: string
  /** 摘要。 */
  summary: string
}

/** 校验 规则的数据结构。 */
export interface ValidationRule {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 执行指令。 */
  instruction: string
  /** 严重程度。 */
  severity: ValidationRuleSeverity
  /** 新关联到章节时的默认启用状态，章节可单独覆盖。 */
  enabled: boolean
  /** 更新时间时间。 */
  updatedAt: string
}

/** 节点 类型 字段的数据结构。 */
export interface NodeTypeField {
  /** 键。 */
  key: string
  /** 显示名称。 */
  label: string
  /** 类型。 */
  type: NodeFieldType
  /** 是否必填。 */
  required: boolean
  /** 默认。 */
  default?: unknown
  /** 选项。 */
  options?: string[]
  /** 描述。 */
  description?: string
}

/** 节点 类型的数据结构。 */
export interface NodeType {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 图标。 */
  icon: NodeTypeIcon
  /** 颜色。 */
  color: SemanticColor
  /** 字段列表。 */
  fields: NodeTypeField[]
  /** 节点类型排序，使用 1024 间隔插入，间隙耗尽时同组重排。 */
  sortOrder: number
  /** 元数据。 */
  meta: Record<string, unknown>
}

/** 层级的数据结构。 */
export interface Level {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 层级。 */
  level: number
}

/** 正典 节点的数据结构。 */
export interface CanonNode {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 节点类型ID。 */
  nodeTypeId: string
  /** 层级ID。 */
  levelId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 数据。 */
  data: Record<string, unknown>
  /** 元数据。 */
  meta: Record<string, unknown>
}

/** 节点 字段的数据结构。 */
export interface NodeField {
  /** 显示名称。 */
  label: string
  /** 值。 */
  value: string
}

/** 审批的数据结构。 */
export interface Approval {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 来源任务ID。 */
  taskId: string
  /** 种类。 */
  kind: ApprovalKind
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 来源。 */
  source: string
  /** 风险等级。 */
  risk: ApprovalRisk
  /** 证据。 */
  evidence: string
  /** 变更内容。 */
  diff: NodeField[]
  /** 模型；排队时为空，由模型池领取时写入。 */
  model: string | null
  /** 状态。 */
  status: ApprovalStatus
  /** 检查结论。 */
  review: string
  /** 创建时间时间。 */
  createdAt: string
}

/** 任务的数据结构。 */
export interface Task {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 工单ID。 */
  goalId?: number
  /** 标题。 */
  title: string
  /** 模型；排队时为空，由模型池领取时写入。 */
  model: string | null
  /** 状态。 */
  status: TaskStatus
  /** 进度。 */
  progress?: number
  /** 更新时间时间。 */
  updatedAt: string
  /** 摘要。 */
  summary: string
}

/** 工单的数据结构。 */
export interface Goal {
  /** ID。 */
  id: number
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 章节ID。 */
  chapterId: number | null
  /** 模型；排队时为空，由模型池领取时写入。 */
  model: string | null
  /** 规划队列状态。 */
  status: TaskStatus
  /** 规划摘要。 */
  summary: string
}

/** 工单列表 数据的数据结构。 */
export interface GoalsData {
  /** 工单列表。 */
  goals: Goal[]
  /** 当前工单ID。 */
  currentGoalId: number | null
}

/** 供应方的数据结构。 */
export interface Provider {
  /** ID。 */
  id: string
  /** 名称。 */
  name: string
  /** 协议。 */
  protocol: ProviderProtocol
  /** baseURL。 */
  baseUrl: string
  /** 状态。 */
  status: ProviderStatus
  /** 键Hint。 */
  keyHint: string
  /** has键。 */
  hasKey: boolean
  /** 模型数量。 */
  modelCount: number
  /** 最后一个Sync。 */
  lastSync: string
}

/** 供应方 凭据的数据结构。 */
export interface ProviderCredential {
  /** 供应方ID。 */
  providerId: string
  /** API键。 */
  apiKey: string
}

/** 模型 Info的数据结构。 */
export interface ModelInfo {
  /** ID。 */
  id: string
  /** 名称。 */
  name: string
  /** 供应方。 */
  provider: string
  /** 供应方ID。 */
  providerId: string
  /** 上下文Window。 */
  contextWindow: string
  /** max输出。 */
  maxOutput: string
  /** 模型能力。 */
  caps: string[]
  /** 价格。 */
  price: string
}

/** Call Log的数据结构。 */
export interface CallLog {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 时间。 */
  time: string
  /** 任务。 */
  task: string
  /** 身份。 */
  identity: AgentIdentity
  /** 模型。 */
  model: string
  /** 词元数量。 */
  tokens: string
  /** 耗时。 */
  latency: string
  /** 是否成功。 */
  success: boolean
}

/** 全局模型池条目。 */
export interface ModelPoolEntry {
  /** ID。 */
  id: string
  /** Agent 角色。 */
  role: AgentIdentity
  /** 模型全局 ID（providerId:modelId）。 */
  providerModel: string
  /** 模型名称。 */
  modelName: string
  /** 供应方名称。 */
  providerName: string
  /** 副本数。 */
  scale: number
}

/** 工作台全局设置。 */
export interface WorkspaceSettings {
  /** 新建作品默认题材。 */
  defaultGenre: ProjectGenre
  /** 新建作品默认目标字数。 */
  defaultTargetWords: number
  /** 任务与审批页刷新间隔（秒）。 */
  taskRefreshSeconds: number
  /** 工作台级向量化模型全局 ID（providerId:modelId）。 */
  embeddingProviderModel: string | null
  /** 更新时间。 */
  updatedAt: string
}

/** 章节 上下文 Item的数据结构。 */
export interface ChapterContextItem {
  /** 层级。 */
  level: ChapterContextLevel
  /** 标题。 */
  title: string
  /** 详情。 */
  detail: string
  /** 原因。 */
  reason: string
}

/** 章节 Assertion的数据结构。 */
export interface ChapterAssertion {
  /** 文本。 */
  text: string
  /** 状态。 */
  state: ChapterAssertionState
  /** 颜色。 */
  color: SemanticColor
  /** 证据。 */
  evidence: string
}

/** 章节 Issue的数据结构。 */
export interface ChapterIssue {
  /** 严重程度。 */
  severity: ChapterIssueSeverity
  /** 颜色。 */
  color: SemanticColor
  /** 标题。 */
  title: string
  /** 详情。 */
  detail: string
  /** 引用。 */
  ref: string
}

/** 章节 Insights的数据结构。 */
export interface ChapterInsights {
  /** 上下文条目列表。 */
  contextItems: ChapterContextItem[]
  /** 断言列表。 */
  assertions: ChapterAssertion[]
  /** 问题列表。 */
  issues: ChapterIssue[]
}

/** 向量 Record的数据结构。 */
export interface EmbeddingRecord {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: string
  /** 标题。 */
  title: string
  /** 分块索引。 */
  chunkIndex: number
  /** 分块数量。 */
  chunkCount: number
  /** 文本。 */
  text: string
  /** 分块内容摘要。 */
  chunkHash: string
  /** 来源摘要。 */
  sourceHash: string
  /** 模型ID。 */
  modelId: string
  /** 供应方ID。 */
  providerId: string
  /** 向量维度。 */
  dimensions: number
  /** 向量。 */
  vector: number[]
  /** 更新时间时间。 */
  updatedAt: string
}

/** 向量 索引 状态的数据结构。 */
export interface EmbeddingIndexStatus {
  /** 是否已配置。 */
  configured: boolean
  /** 原因。 */
  reason: string | null
  /** 模型ID。 */
  modelId: string | null
  /** 模型名称。 */
  modelName: string | null
  /** 供应方名称。 */
  providerName: string | null
  /** 向量维度。 */
  dimensions: number
  /** 文本分块。 */
  chunks: number
  /** 章节列表。 */
  chapters: number
  /** 节点列表。 */
  nodes: number
  /** 最后一个Indexed时间。 */
  lastIndexedAt: string | null
}

/** Semantic 检索 结果的数据结构。 */
export interface SemanticSearchResult {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: string
  /** 标题。 */
  title: string
  /** 文本片段。 */
  snippet: string
  /** 匹配分数。 */
  score: number
  /** 链接地址。 */
  href: string
  /** 分块索引。 */
  chunkIndex: number
}

/** Semantic 检索 Response的数据结构。 */
export interface SemanticSearchResponse {
  /** 是否可用。 */
  available: boolean
  /** 原因。 */
  reason: string | null
  /** 模型ID。 */
  modelId: string | null
  /** 结果列表。 */
  results: SemanticSearchResult[]
}

/** Studio 状态的数据结构。 */
export interface StudioState {
  /** 项目列表。 */
  projects: Project[]
  /** 章节列表。 */
  chapters: Chapter[]
  /** 章节关系。 */
  chapterRelations: ChapterRelations[]
  /** 校验规则列表。 */
  validationRules: ValidationRule[]
  /** 节点列表。 */
  nodes: CanonNode[]
  /** 节点类型列表。 */
  nodeTypes: NodeType[]
  /** 层级列表。 */
  levels: Level[]
  /** 审批列表。 */
  approvals: Approval[]
  /** 任务列表。 */
  tasks: Task[]
  /** 供应方列表。 */
  providers: Provider[]
  /** 供应方凭据列表。 */
  providerCredentials: ProviderCredential[]
  /** 模型列表。 */
  models: ModelInfo[]
  /** 向量列表。 */
  embeddings: EmbeddingRecord[]
}

/** Dashboard 数据的数据结构。 */
export interface DashboardData {
  /** 小说列表。 */
  novels: Project[]
  /** pending审批列表。 */
  pendingApprovals: Approval[]
  /** 活跃的Tasks。 */
  activeTasks: Task[]
  /** running任务数量。 */
  runningTaskCount: number
  /** queued任务数量。 */
  queuedTaskCount: number
  /** 节点数量。 */
  nodeCount: number
  /** 节点小说数量。 */
  nodeNovelCount: number
}
