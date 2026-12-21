/** 视图对象（VO）：前端消费的数据，包含已格式化的展示字段，不直接等同于接口 DTO。 */

/* ============================== 作品 / 分卷 ============================== */

export interface VolumeVo {
  id: string
  title: string
  description: string | null
  status: VolumeStatus
  sortOrder: number
}

export interface NovelVo {
  id: string
  title: string
  /** 自由文本题材。 */
  genre: string
  premise: string
  status: NovelStatus
  cover: NovelCover
  targetWords: number
  wordCount: number
  chapterCount: number
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  /** 相对时间展示文案。 */
  updatedAtLabel: string
  volumes: VolumeVo[]
}

/* ============================== 章节 ============================== */

export interface ChapterSummaryVo {
  id: string
  novelId: string
  volumeId: string
  volumeTitle: string
  title: string
  status: ChapterStatus
  wordCount: number
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  /** 相对时间展示文案。 */
  updatedAtLabel: string
  summary: string
  sortOrder: number
}

export interface ChapterVo extends ChapterSummaryVo {
  content: string
}

export interface PageVo<T> {
  total: number
  page: number
  pageSize: number
  items: T[]
}

export type ChapterPageVo = PageVo<ChapterSummaryVo>

export interface ChapterVolumeCountVo {
  volumeId: string
  count: number
}

export interface ChapterStatsVo {
  total: number
  volumes: ChapterVolumeCountVo[]
}

export interface ChapterNodeRelationVo {
  nodeId: string
  relation: string
  note: string
}

export interface ChapterRuleRelationVo {
  ruleId: string
  enabled: boolean
}

export interface ChapterRelationsVo {
  chapterId: string
  nodeRelations: ChapterNodeRelationVo[]
  previousChapterIds: string[]
  ruleRelations: ChapterRuleRelationVo[]
}

export interface ChapterPreviousCandidateVo {
  id: string
  title: string
  volumeTitle: string
  summary: string
}

/* ============================== 校验规则 ============================== */

export interface ValidationRuleVo {
  id: string
  novelId: string
  name: string
  description: string
  instruction: string
  severity: ValidationRuleSeverity
  enabled: boolean
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  /** 相对时间展示文案。 */
  updatedAtLabel: string
}

/* ============================== 工具集 ============================== */

export interface ToolsetToolVo {
  name: string
  title: string
  description: string
  allowedIdentities: AgentIdentity[]
  required: boolean
  enabled: boolean
}

export interface ToolsetGroupVo {
  key: ToolsetKey
  title: string
  description: string
  icon: string
  tools: ToolsetToolVo[]
}

export interface NovelToolsetsVo {
  novelId: string
  groups: ToolsetGroupVo[]
}

/* ============================== 设定：节点类型 / 层级 / 节点 ============================== */

export interface NodeTypeVo {
  id: string
  novelId: string
  type: string
  name: string
  description: string | null
  icon: NodeTypeIcon
  color: SemanticColor
  fields: NodeTypeField[]
  sortOrder: number
  meta: Record<string, unknown>
}

export interface LevelVo {
  id: string
  novelId: string
  name: string
  description: string | null
  level: number
}

export interface CanonNodeVo {
  id: string
  novelId: string
  nodeTypeId: string
  levelId: string
  name: string
  description: string | null
  data: Record<string, unknown>
  meta: Record<string, unknown>
}

/** 节点动态字段在界面上的行展示结构。 */
export interface NodeFieldRowVo {
  key: string
  label: string
  required: boolean
  value: string
}

/* ============================== 协作：审批 / 任务 / 工单 ============================== */

export interface ApprovalVo {
  id: string
  novelId: string
  /** 作品标题（队列接口附带）。 */
  novelTitle?: string
  taskId: string
  kind: ApprovalKind
  title: string
  description: string
  source: string
  risk: ApprovalRisk
  evidence: string
  diff: NodeField[]
  status: ApprovalStatus
  review: string
  /** ISO 8601 时间字符串。 */
  createdAt: string
  /** 日期时间展示文案。 */
  createdAtLabel: string
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  /** 日期时间展示文案。 */
  updatedAtLabel: string
}

export interface TaskVo {
  id: string
  novelId: string
  /** 作品标题（队列接口附带）。 */
  novelTitle?: string
  goalId: number | null
  /** 工单标题（队列接口附带）。 */
  goalTitle?: string | null
  chapterId: number | null
  /** 关联章节标题（队列接口附带）。 */
  chapterTitle?: string | null
  title: string
  status: TaskStatus
  progress?: number
  /** ISO 8601 时间字符串。 */
  createdAt: string
  /** 日期时间展示文案。 */
  createdAtLabel: string
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  /** 日期时间展示文案。 */
  updatedAtLabel: string
  summary: string
}

export interface GoalVo {
  id: number
  novelId: string
  /** 作品标题（队列接口附带）。 */
  novelTitle?: string
  title: string
  description: string
  chapterId: number | null
  /** 关联章节标题（队列接口附带）。 */
  chapterTitle?: string | null
  /** 是否已生成任务（队列接口附带）。 */
  hasTasks?: boolean
  status: TaskStatus
  /** ISO 8601 时间字符串。 */
  createdAt: string
  /** 日期时间展示文案。 */
  createdAtLabel: string
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  /** 日期时间展示文案。 */
  updatedAtLabel: string
  summary: string
}

export interface GoalsVo {
  goals: GoalVo[]
  currentGoalId: number | null
}

export interface QueueBucketVo<T, S extends string = string> {
  items: T[]
  total: number
  statusCounts: Partial<Record<S, number>>
}

export interface QueueOverviewVo {
  goals: QueueBucketVo<GoalVo, TaskStatus>
  tasks: QueueBucketVo<TaskVo, TaskStatus>
  checkerApprovals: QueueBucketVo<ApprovalVo, ApprovalStatus>
  userApprovals: QueueBucketVo<ApprovalVo, ApprovalStatus>
}

export interface ChapterOptionVo {
  id: string
  title: string
  volumeTitle: string
}

export interface CallLogVo {
  id: string
  novelId: string
  /** 来源对象标题，空时为 null。 */
  title: string | null
  identity: AgentIdentity
  model: string
  inputTokens: number
  outputTokens: number
  latencyMs: number
  success: boolean
  /** ISO 8601 时间字符串。 */
  createdAt: string
  /** 日期时间展示文案。 */
  timeLabel: string
  /** 来源对象展示文案，空时显示占位符。 */
  taskTitle: string
  /** Token 展示文案。 */
  tokensLabel: string
  /** 耗时展示文案。 */
  latencyLabel: string
}

/* ============================== 模型 / 供应方 / 模型池 ============================== */

export interface ProviderVo {
  id: string
  name: string
  protocol: ProviderProtocol
  baseUrl: string
  status: ProviderStatus
  keyHint: string
  hasKey: boolean
  modelCount: number
  /** ISO 8601 时间字符串。 */
  lastSyncedAt: string | null
  /** 上次同步的相对时间展示文案。 */
  lastSyncLabel: string
}

export interface ModelInfoVo {
  id: string
  name: string
  provider: string
  providerId: string
  contextWindow: string
  maxOutput: string
  caps: string[]
  price: string
}

export interface ModelPoolEntryVo {
  id: string
  role: AgentIdentity
  providerModel: string
  modelName: string
  providerName: string
  scale: number
}

/* ============================== 工作台设置 / 向量化 ============================== */

export interface WorkspaceSettingsVo {
  defaultGenre: string
  defaultTargetWords: number
  taskRefreshSeconds: number
  embeddingProviderModel: string | null
  /** ISO 8601 时间字符串。 */
  updatedAt: string
}

export interface EmbeddingIndexStatusVo {
  configured: boolean
  reason: string | null
  modelId: string | null
  modelName: string | null
  providerName: string | null
  dimensions: number
  chunks: number
  chapters: number
  nodes: number
  /** ISO 8601 时间字符串。 */
  lastIndexedAt: string | null
  /** 最后索引时间的相对时间展示文案。 */
  lastIndexedAtLabel: string | null
}

export interface SemanticSearchResultVo {
  sourceType: EmbeddingSourceType
  sourceId: string
  title: string
  snippet: string
  score: number
  href: string
  chunkIndex: number
}

export interface SemanticSearchResponseVo {
  modelId: string
  results: SemanticSearchResultVo[]
}

/* ============================== 工作台 ============================== */

export interface DashboardVo {
  novels: NovelVo[]
  pendingApprovals: ApprovalVo[]
  pendingApprovalCount: number
  activeTasks: TaskVo[]
  runningTaskCount: number
  queuedTaskCount: number
  nodeCount: number
  nodeNovelCount: number
}
