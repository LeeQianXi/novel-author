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
  ROLE_NAMES,
  TASK_STATUSES,
  VALIDATION_RULE_SEVERITIES,
  VOLUME_STATUSES
} from './enums'
// 封面颜色
export type CoverKey = typeof COVER_KEYS[number]
// 小说状态
export type ProjectStatus = typeof PROJECT_STATUSES[number]
// 分卷状态
export type VolumeStatus = typeof VOLUME_STATUSES[number]
// 章节状态
export type ChapterStatus = typeof CHAPTER_STATUSES[number]
// 验证规则严重性
export type ValidationRuleSeverity = typeof VALIDATION_RULE_SEVERITIES[number]
// 节点字段类型
export type NodeFieldType = typeof NODE_FIELD_TYPES[number]
// 常见图标
export type NodeTypeIcon = typeof NODE_TYPE_ICONS[number]
// 任务状态
export type TaskStatus = typeof TASK_STATUSES[number]
// 供应方状态
export type ProviderStatus = typeof PROVIDER_STATUSES[number]
// 供应方协议
export type ProviderProtocol = typeof PROVIDER_PROTOCOLS[number]
// Embedding源类型
export type EmbeddingSourceType = typeof EMBEDDING_SOURCE_TYPES[number]
// 模型身份
export type RoleName = typeof ROLE_NAMES[number]
// 顺序调整方位
export type OrderPosition = typeof ORDER_POSITIONS[number]
// 保存状态
export type SaveStatus = typeof SAVE_STATUSES[number]
// 小说
export interface Project {
  // 小说id
  id: string
  // 标题
  title: string
  // 题材
  genre: string
  // 前情提要
  premise: string
  // 状态
  status: ProjectStatus
  // 封面
  cover: CoverKey
  // 字数
  wordCount: number
  // 总章节数
  chapterCount: number
  // 上次更新
  updatedAt: Date
  // 分卷
  volumes: Volume[]
}
// 分卷
export interface Volume {
  // 分卷id
  id: string
  // 标题
  title: string
  // 描述
  description: string | null
  // 分卷状态
  status: VolumeStatus
  // 运行态卷排序，对应数据库 volume.sort_order，使用 1024 间隔插入。
  sortOrder: number
}
// 章节
export interface Chapter {
  // 章节id
  id: string
  // 标题
  title: string
  // 章节状态
  status: ChapterStatus
  // 章节字数
  words: number
  // 上次更改日期
  updatedAt: Date
  // 章节总结
  summary: string
  // 章节内容
  content: string
  // 运行态卷内排序，对应数据库 chapter_volume.sort_order。
  sortOrder: number
}
// 章节预览
export type ChapterSummary = Omit<Chapter, 'content'>
// 分页
export type SplitPage<T> = {
  total: number
  page: number
  pageSize: number
  items: T[]
}

export interface ChapterVolumeCount {
  volumeId: string
  count: number
}

export interface ChapterStats {
  total: number
  volumes: ChapterVolumeCount[]
}

export interface ChapterNodeRelation {
  nodeId: string
  relation: string
  note: string
}

export interface ChapterRelations {
  chapterId: string
  nodeRelations: ChapterNodeRelation[]
  /** 手动选择的前文章节；紧邻上一章按章节顺序派生，不写入此字段。 */
  previousChapterIds: string[]
  ruleRelations: ChapterRuleRelation[]
}

export interface ChapterRuleRelation {
  ruleId: string
  enabled: boolean
}

export interface ChapterPreviousCandidate {
  id: string
  title: string
  volume: string
  summary: string
}

export interface ValidationRule {
  id: string
  projectId: string
  name: string
  description: string
  instruction: string
  severity: ValidationRuleSeverity
  /** 新关联到章节时的默认启用状态，章节可单独覆盖。 */
  enabled: boolean
  updatedAt: string
}

export interface NodeTypeField {
  key: string
  label: string
  type: NodeFieldType
  required: boolean
  default?: unknown
  options?: string[]
  description?: string
}

export interface NodeType {
  id: string
  projectId: string
  type: string
  name: string
  description: string | null
  icon: NodeTypeIcon
  color: SemanticColor
  fields: NodeTypeField[]
  /** 节点类型排序，使用 1024 间隔插入，间隙耗尽时同组重排。 */
  sortOrder: number
  meta: Record<string, unknown>
}

export interface Level {
  id: string
  projectId: string
  name: string
  description: string | null
  level: number
}

export interface CanonNode {
  id: string
  projectId: string
  nodeTypeId: string
  levelId: string
  name: string
  description: string | null
  data: Record<string, unknown>
  meta: Record<string, unknown>
}

export interface NodeField {
  label: string
  value: string
}

export interface Approval {
  id: string
  projectId: string
  kind: ApprovalKind
  title: string
  description: string
  source: string
  risk: ApprovalRisk
  evidence: string
  diff: NodeField[]
  status: ApprovalStatus
  createdAt: string
}

export interface Task {
  id: string
  projectId: string
  goalId?: number
  title: string
  role: RoleName
  model: string
  status: TaskStatus
  progress?: number
  updatedAt: string
  summary: string
}

export interface Goal {
  id: number
  title: string
  description: string
  chapterId: number | null
}

export interface GoalsData {
  goals: Goal[]
  currentGoalId: number | null
}

export interface Provider {
  id: string
  name: string
  protocol: ProviderProtocol
  baseUrl: string
  status: ProviderStatus
  keyHint: string
  hasKey: boolean
  modelCount: number
  lastSync: string
}

export interface ProviderCredential {
  providerId: string
  apiKey: string
}

export interface ModelInfo {
  id: string
  name: string
  provider: string
  providerId: string
  contextWindow: string
  maxOutput: string
  caps: string[]
  price: string
}

export interface RoleBinding {
  id: string
  projectId: string
  role: RoleName
  primary: string
  backup: string
  output: string
  permission: string
}

export interface CallLog {
  id: string
  projectId: string
  time: string
  task: string
  role: RoleName
  model: string
  tokens: string
  latency: string
  success: boolean
}

export interface ChapterContextItem {
  level: ChapterContextLevel
  title: string
  detail: string
  reason: string
}

export interface ChapterAssertion {
  text: string
  state: ChapterAssertionState
  color: SemanticColor
  evidence: string
}

export interface ChapterIssue {
  severity: ChapterIssueSeverity
  color: SemanticColor
  title: string
  detail: string
  ref: string
}

export interface ChapterInsights {
  contextItems: ChapterContextItem[]
  assertions: ChapterAssertion[]
  issues: ChapterIssue[]
}

export interface EmbeddingRecord {
  id: string
  projectId: string
  sourceType: EmbeddingSourceType
  sourceId: string
  title: string
  chunkIndex: number
  chunkCount: number
  text: string
  chunkHash: string
  sourceHash: string
  modelId: string
  providerId: string
  dimensions: number
  vector: number[]
  updatedAt: string
}

export interface EmbeddingIndexStatus {
  configured: boolean
  reason: string | null
  modelId: string | null
  modelName: string | null
  providerName: string | null
  dimensions: number
  chunks: number
  chapters: number
  nodes: number
  lastIndexedAt: string | null
}

export interface SemanticSearchResult {
  sourceType: EmbeddingSourceType
  sourceId: string
  title: string
  snippet: string
  score: number
  href: string
  chunkIndex: number
}

export interface SemanticSearchResponse {
  available: boolean
  reason: string | null
  modelId: string | null
  results: SemanticSearchResult[]
}

export interface StudioState {
  projects: Project[]
  chapters: Chapter[]
  chapterRelations: ChapterRelations[]
  validationRules: ValidationRule[]
  nodes: CanonNode[]
  nodeTypes: NodeType[]
  levels: Level[]
  approvals: Approval[]
  tasks: Task[]
  providers: Provider[]
  providerCredentials: ProviderCredential[]
  models: ModelInfo[]
  roleBindings: RoleBinding[]
  embeddings: EmbeddingRecord[]
}

export interface DashboardData {
  novels: Project[]
  pendingApprovals: Approval[]
  activeTasks: Task[]
  runningTaskCount: number
  queuedTaskCount: number
  nodeCount: number
  nodeNovelCount: number
}
