import type {
  APPROVAL_DECISIONS,
  APPROVAL_KINDS,
  APPROVAL_RISKS,
  APPROVAL_STATUSES,
  ASSERTION_STATES,
  CHAPTER_CONTEXT_LEVELS,
  CHAPTER_ORDER_POSITIONS,
  CHAPTER_SAVE_STATUSES,
  CHAPTER_STATUSES,
  COVER_KEYS,
  EMBEDDING_SOURCE_TYPES,
  ISSUE_SEVERITIES,
  NODE_FIELD_TYPES,
  NODE_TYPE_ICONS,
  PROJECT_GENRES,
  PROJECT_STATUSES,
  PROVIDER_PROTOCOLS,
  PROVIDER_STATUSES,
  ROLE_NAMES,
  SEMANTIC_COLORS,
  TASK_STATUSES,
  VALIDATION_RULE_SEVERITIES,
  VOLUME_STATUSES
} from './enums'

export type CoverKey = typeof COVER_KEYS[number]

export type SemanticColor = typeof SEMANTIC_COLORS[number]

export type ProjectStatus = typeof PROJECT_STATUSES[number]

export type ProjectGenre = typeof PROJECT_GENRES[number]

export type VolumeStatus = typeof VOLUME_STATUSES[number]

export type ChapterStatus = typeof CHAPTER_STATUSES[number]

export type ValidationRuleSeverity = typeof VALIDATION_RULE_SEVERITIES[number]

export type NodeFieldType = typeof NODE_FIELD_TYPES[number]

export type NodeTypeIcon = typeof NODE_TYPE_ICONS[number]

export type ApprovalKind = typeof APPROVAL_KINDS[number]

export type ApprovalRisk = typeof APPROVAL_RISKS[number]

export type ApprovalDecision = typeof APPROVAL_DECISIONS[number]

export type ApprovalStatus = typeof APPROVAL_STATUSES[number]

export type TaskStatus = typeof TASK_STATUSES[number]

export type ProviderStatus = typeof PROVIDER_STATUSES[number]

export type ProviderProtocol = typeof PROVIDER_PROTOCOLS[number]

export type EmbeddingSourceType = typeof EMBEDDING_SOURCE_TYPES[number]

export type RoleName = typeof ROLE_NAMES[number]

export type ChapterOrderPosition = typeof CHAPTER_ORDER_POSITIONS[number]

export type ChapterSaveStatus = typeof CHAPTER_SAVE_STATUSES[number]

export type ChapterContextLevel = typeof CHAPTER_CONTEXT_LEVELS[number]

export type ChapterAssertionState = typeof ASSERTION_STATES[number]

export type ChapterIssueSeverity = typeof ISSUE_SEVERITIES[number]

export interface Volume {
  id: string
  title: string
  description: string | null
  status: VolumeStatus
  /** 运行态卷排序，对应数据库 volume.sort_order，使用 1024 间隔插入。 */
  sortOrder: number
}

export interface Project {
  id: string
  title: string
  genre: ProjectGenre
  premise: string
  status: ProjectStatus
  cover: CoverKey
  targetWords: number
  wordCount: number
  chapterCount: number
  updatedAt: string
  volumes: Volume[]
}

export interface Chapter {
  id: string
  projectId: string
  volume: string
  title: string
  status: ChapterStatus
  words: number
  updatedAt: string
  summary: string
  content: string
  /** 运行态卷内排序，对应数据库 chapter_volume.sort_order。 */
  sortOrder: number
}

export type ChapterSummary = Omit<Chapter, 'content'>

export interface ChapterPage {
  items: ChapterSummary[]
  total: number
  page: number
  pageSize: number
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
  title: string
  role: RoleName
  model: string
  status: TaskStatus
  progress?: number
  updatedAt: string
  summary: string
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
