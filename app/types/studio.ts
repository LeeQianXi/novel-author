export type CoverKey = 'amber' | 'jade' | 'indigo' | 'rose'

export type SemanticColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'

export type ProjectStatus = 'draft' | 'serializing' | 'completed'

export type VolumeStatus = 'planned' | 'writing' | 'completed'

export interface Volume {
  id: string
  title: string
  description: string | null
  status: VolumeStatus
}

export interface Project {
  id: string
  title: string
  genre: string
  premise: string
  status: ProjectStatus
  cover: CoverKey
  targetWords: number
  wordCount: number
  chapterCount: number
  updatedAt: string
  volumes: Volume[]
}

export type ChapterStatus = 'canon' | 'draft' | 'review' | 'planned'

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
  previousChapterIds: string[]
}

export interface ChapterPreviousCandidate {
  id: string
  title: string
  volume: string
  summary: string
}

export type NodeFieldType = 'string' | 'text' | 'number' | 'boolean' | 'date' | 'enum' | 'json'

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
  icon: string
  color: SemanticColor
  fields: NodeTypeField[]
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

export type ApprovalKind = 'setting_change' | 'chapter_submit' | 'new_node' | 'state_extraction'

export type ApprovalRisk = 'low' | 'medium' | 'high'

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
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
}

export type TaskStatus = 'queued' | 'running' | 'blocked' | 'done' | 'failed'

export interface Task {
  id: string
  projectId: string
  title: string
  role: string
  model: string
  status: TaskStatus
  progress?: number
  updatedAt: string
  summary: string
}

export type ProviderStatus = 'connected' | 'configured' | 'unconfigured'

export interface Provider {
  id: string
  name: string
  baseUrl: string
  status: ProviderStatus
  keyHint: string
  modelCount: number
  lastSync: string
}

export interface ModelInfo {
  id: string
  name: string
  provider: string
  contextWindow: string
  maxOutput: string
  caps: string[]
  price: string
}

export interface RoleBinding {
  id: string
  projectId: string
  role: string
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
  role: string
  model: string
  tokens: string
  latency: string
  success: boolean
}

export interface ChapterContextItem {
  level: string
  title: string
  detail: string
  reason: string
}

export interface ChapterAssertion {
  text: string
  state: string
  color: SemanticColor
  evidence: string
}

export interface ChapterIssue {
  severity: string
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

export interface StudioState {
  projects: Project[]
  chapters: Chapter[]
  chapterRelations: ChapterRelations[]
  nodes: CanonNode[]
  nodeTypes: NodeType[]
  levels: Level[]
  approvals: Approval[]
  tasks: Task[]
  providers: Provider[]
  models: ModelInfo[]
  roleBindings: RoleBinding[]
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
