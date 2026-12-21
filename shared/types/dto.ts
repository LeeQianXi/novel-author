/** API 传输对象（DTO）：服务端与客户端之间传输的原始数据，不含展示格式化字段。 */
import type {
  AgentIdentity,
  ApprovalDecision,
  ApprovalKind,
  ApprovalRisk,
  ApprovalStatus,
  ChapterStatus,
  EmbeddingSourceType,
  NodeTypeIcon,
  NovelCover,
  NovelStatus,
  OrderPosition,
  ProviderProtocol,
  ProviderStatus,
  SemanticColor,
  TaskStatus,
  ToolsetKey,
  ValidationRuleSeverity,
  VolumeStatus
} from './enums'
import type { NodeField, NodeTypeField } from './domain'

/* ============================== 作品 / 分卷 ============================== */

export interface VolumeDto {
  id: string
  title: string
  description: string | null
  status: VolumeStatus
  sortOrder: number
}

export interface NovelDto {
  id: string
  title: string
  /** 自由文本题材，不限定为枚举值。 */
  genre: string
  premise: string
  status: NovelStatus
  cover: NovelCover
  targetWords: number
  wordCount: number
  chapterCount: number
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  volumes: VolumeDto[]
}

export interface VolumeInputDto {
  id: string
  title: string
  description?: string | null
  status: VolumeStatus
}

export interface CreateNovelDto {
  title: string
  genre: string
  premise: string
  targetWords: number
}

export interface UpdateNovelDto {
  title?: string
  genre?: string
  premise?: string
  status?: NovelStatus
  cover?: NovelCover
  targetWords?: number
  volumes?: VolumeInputDto[]
}

export interface MigrateVolumeDto {
  targetVolumeId: string
}

/* ============================== 章节 ============================== */

export interface ChapterSummaryDto {
  id: string
  novelId: string
  volumeId: string
  volumeTitle: string
  title: string
  status: ChapterStatus
  wordCount: number
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  summary: string
  sortOrder: number
}

export interface ChapterDto extends ChapterSummaryDto {
  content: string
}

export interface PageDto<T> {
  total: number
  page: number
  pageSize: number
  items: T[]
}

export type ChapterPageDto = PageDto<ChapterSummaryDto>

export interface ChapterVolumeCountDto {
  volumeId: string
  count: number
}

export interface ChapterStatsDto {
  total: number
  volumes: ChapterVolumeCountDto[]
}

export interface ChapterNodeRelationDto {
  nodeId: string
  relation: string
  note: string
}

export interface ChapterRuleRelationDto {
  ruleId: string
  enabled: boolean
}

export interface ChapterRelationsDto {
  chapterId: string
  nodeRelations: ChapterNodeRelationDto[]
  previousChapterIds: string[]
  ruleRelations: ChapterRuleRelationDto[]
}

export interface ChapterPreviousCandidateDto {
  id: string
  title: string
  volumeTitle: string
  summary: string
}

export interface CreateChapterDto {
  volumeId?: string
  title?: string
}

export interface UpdateChapterDto {
  title?: string
  summary?: string
  content?: string
  status?: ChapterStatus
}

export interface MoveChapterDto {
  targetVolumeId: string
}

export interface OrderChapterDto {
  targetChapterId: string
  position: OrderPosition
}

export interface OrderVolumeDto {
  targetVolumeId: string
  position: OrderPosition
}

export interface ChapterPageQueryDto {
  volumeId: string
  page?: number
  pageSize?: number
}

export interface UpdateChapterRelationsDto {
  nodeRelations?: Array<{
    nodeId: string
    relation?: string
    note?: string
  }>
  previousChapterIds?: string[]
  ruleRelations?: Array<{
    ruleId: string
    enabled?: boolean
  }>
}

/* ============================== 校验规则 ============================== */

export interface ValidationRuleDto {
  id: string
  novelId: string
  name: string
  description: string
  instruction: string
  severity: ValidationRuleSeverity
  enabled: boolean
  /** ISO 8601 时间字符串。 */
  updatedAt: string
}

export interface CreateValidationRuleDto {
  name: string
  description?: string
  instruction: string
  severity?: ValidationRuleSeverity
  enabled?: boolean
}

export interface UpdateValidationRuleDto {
  name?: string
  description?: string
  instruction?: string
  severity?: ValidationRuleSeverity
  enabled?: boolean
}

/* ============================== 设定：节点类型 / 层级 / 节点 ============================== */

export interface NodeTypeDto {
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

export interface CreateNodeTypeDto {
  type: string
  name: string
  description?: string | null
  icon?: NodeTypeIcon
  color: SemanticColor
  fields?: NodeTypeField[]
  sortOrder?: number
}

export interface UpdateNodeTypeDto {
  type?: string
  name?: string
  description?: string | null
  icon?: NodeTypeIcon
  color?: SemanticColor
  fields?: NodeTypeField[]
  sortOrder?: number
  meta?: Record<string, unknown>
}

export interface OrderNodeTypeDto {
  targetTypeId: string
  position: OrderPosition
}

export interface LevelDto {
  id: string
  novelId: string
  name: string
  description: string | null
  level: number
}

export interface CreateLevelDto {
  name: string
  level: number
  description?: string | null
}

export interface UpdateLevelDto {
  name?: string
  level?: number
  description?: string | null
}

export interface MigrateLevelDto {
  targetLevelId: string
}

export interface CanonNodeDto {
  id: string
  novelId: string
  nodeTypeId: string
  levelId: string
  name: string
  description: string | null
  data: Record<string, unknown>
  meta: Record<string, unknown>
}

export interface CreateNodeDto {
  nodeTypeId: string
  levelId: string
  name: string
  description?: string | null
  data?: Record<string, unknown>
  meta?: Record<string, unknown>
}

export interface UpdateNodeDto {
  nodeTypeId?: string
  levelId?: string
  name?: string
  description?: string | null
  data?: Record<string, unknown>
  meta?: Record<string, unknown>
}

/* ============================== 协作：审批 / 任务 / 工单 ============================== */

export interface ApprovalDto {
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
  /** ISO 8601 时间字符串。 */
  updatedAt: string
}

export interface DecideApprovalDto {
  decision: ApprovalDecision
}

export interface ApprovalDecisionResultDto {
  id: string
  status: ApprovalDecision
}

export interface ApprovalReviewResultDto {
  id: string
  status: 'pending' | 'changes_requested'
  taskId?: string
}

export interface TaskDto {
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
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  summary: string
}

export interface GoalDto {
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
  /** ISO 8601 时间字符串。 */
  updatedAt: string
  summary: string
}

export interface GoalsDto {
  goals: GoalDto[]
  currentGoalId: number | null
}

export interface QueueBucketDto<T, S extends string = string> {
  items: T[]
  total: number
  statusCounts: Partial<Record<S, number>>
}

export interface QueueOverviewDto {
  goals: QueueBucketDto<GoalDto, TaskStatus>
  tasks: QueueBucketDto<TaskDto, TaskStatus>
  checkerApprovals: QueueBucketDto<ApprovalDto, ApprovalStatus>
  userApprovals: QueueBucketDto<ApprovalDto, ApprovalStatus>
}

export interface ChapterOptionDto {
  id: string
  title: string
  volumeTitle: string
}

export interface CreateGoalDto {
  title: string
  description: string
  chapterId?: number | null
}

export interface UpdateGoalDto {
  title?: string
  description?: string
  chapterId?: number | null
}

export interface CreateTaskDto {
  title: string
  brief?: string
  chapterId?: number | null
}

export interface CallLogDto {
  id: string
  novelId: string
  title: string | null
  identity: AgentIdentity
  model: string
  inputTokens: number
  outputTokens: number
  latencyMs: number
  success: boolean
  /** ISO 8601 时间字符串。 */
  createdAt: string
}

/* ============================== 模型 / 供应方 / 模型池 ============================== */

export interface ProviderDto {
  id: string
  name: string
  protocol: ProviderProtocol
  baseUrl: string
  status: ProviderStatus
  keyHint: string
  hasKey: boolean
  modelCount: number
  /** ISO 8601 时间字符串；从未同步时为 null。 */
  lastSyncedAt: string | null
}

export interface CreateProviderDto {
  name: string
  protocol: ProviderProtocol
  baseUrl: string
  apiKey?: string
}

export interface UpdateProviderDto {
  name?: string
  protocol?: ProviderProtocol
  baseUrl?: string
  apiKey?: string
  clearApiKey?: boolean
}

export interface ProviderCheckResultDto {
  latencyMs: number
  modelCount: number
}

export interface ModelInfoDto {
  id: string
  name: string
  provider: string
  providerId: string
  contextWindow: string
  maxOutput: string
  caps: string[]
  price: string
}

export interface ModelTestResultDto {
  output: string
  latencyMs: number
}

export interface ModelPoolEntryDto {
  id: string
  role: AgentIdentity
  providerModel: string
  modelName: string
  providerName: string
  scale: number
}

export interface CreateModelPoolEntryDto {
  role: AgentIdentity
  providerModel: string
  scale: number
}

export interface UpdateModelPoolEntryDto {
  scale: number
}

/* ============================== 工具集 ============================== */

export interface ToolsetToolDto {
  name: string
  title: string
  description: string
  allowedIdentities: AgentIdentity[]
  /** 必需工具始终启用，不可停用。 */
  required: boolean
  enabled: boolean
}

export interface ToolsetGroupDto {
  key: ToolsetKey
  title: string
  description: string
  icon: string
  tools: ToolsetToolDto[]
}

export interface NovelToolsetsDto {
  novelId: string
  groups: ToolsetGroupDto[]
}

export interface UpdateNovelToolsetsDto {
  changes: Array<{
    name: string
    enabled: boolean
  }>
}

/* ============================== 工作台设置 / 向量化 ============================== */

export interface WorkspaceSettingsDto {
  /** 新建作品默认题材，自由文本。 */
  defaultGenre: string
  defaultTargetWords: number
  taskRefreshSeconds: number
  embeddingProviderModel: string | null
  /** ISO 8601 时间字符串。 */
  updatedAt: string
}

export interface UpdateWorkspaceSettingsDto {
  defaultGenre?: string
  defaultTargetWords?: number
  taskRefreshSeconds?: number
  embeddingProviderModel?: string | null
}

export interface EmbeddingIndexStatusDto {
  configured: boolean
  reason: string | null
  modelId: string | null
  modelName: string | null
  providerName: string | null
  dimensions: number
  chunks: number
  chapters: number
  nodes: number
  /** ISO 8601 时间字符串；从未索引时为 null。 */
  lastIndexedAt: string | null
}

export interface SemanticSearchResultDto {
  sourceType: EmbeddingSourceType
  sourceId: string
  title: string
  snippet: string
  score: number
  href: string
  chunkIndex: number
}

export interface SemanticSearchResponseDto {
  modelId: string
  results: SemanticSearchResultDto[]
}

export interface SemanticSearchDto {
  query: string
  limit?: number
}

/* ============================== 工作台 / 通用结果 ============================== */

export interface DashboardDto {
  novels: NovelDto[]
  pendingApprovals: ApprovalDto[]
  pendingApprovalCount: number
  activeTasks: TaskDto[]
  runningTaskCount: number
  queuedTaskCount: number
  nodeCount: number
  nodeNovelCount: number
}

export interface OkDto {
  ok: true
}

export interface DeleteLevelResultDto {
  ok: true
  removedNodes: number
}

export interface MigratedResultDto {
  migrated: number
}

export interface RemoveNodesResultDto {
  removedNodes: number
}
