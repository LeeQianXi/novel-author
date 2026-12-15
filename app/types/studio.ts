export type CoverKey = 'amber' | 'jade' | 'indigo' | 'rose'

export type SemanticColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'

export interface Project {
  id: string
  title: string
  genre: string
  premise: string
  status: '筹备中' | '连载中' | '已完结'
  cover: CoverKey
  targetWords: number
  wordCount: number
  updatedAt: string
  volumes: string[]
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

export interface NodeType {
  id: string
  name: string
  color: SemanticColor
  icon: string
}

export type EdgeClass = 'struct' | 'mesh' | 'skip'

export interface NodeField {
  label: string
  value: string
}

export interface NodeRelation {
  type: string
  label: string
  targetId: string
  edgeClass: EdgeClass
}

export interface Evidence {
  chapterTitle: string
  quote: string
  revision?: number
}

export interface NodeFrontier {
  latest: string
  next: string
  obligations: string[]
}

export interface CanonNode {
  id: string
  projectId: string
  typeId: string
  name: string
  scope: string
  status: '正典' | '提议'
  version: number
  summary: string
  staticFields?: NodeField[]
  stateFields?: NodeField[]
  relations: NodeRelation[]
  evidence: Evidence[]
  frontier?: NodeFrontier
}

export interface Approval {
  id: string
  projectId: string
  kind: '设定变更' | '章节提交' | '新节点' | '状态抽取'
  title: string
  description: string
  source: string
  risk: '低' | '中' | '高'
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

export interface Provider {
  id: string
  name: string
  baseUrl: string
  status: '已连接' | '已配置' | '未配置'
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
