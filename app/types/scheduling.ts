import type { UIMessage } from 'ai'
import type { ProjectGenre, ProjectStatus, RoleName } from './studio'

export const SCHEDULING_MEMBER_STATUSES = [
  'idle',
  'running',
  'waiting',
  'paused',
  'error'
] as const

export const SCHEDULING_INTERVENTION_ACTIONS = [
  'interrupt',
  'pause',
  'resume',
  'retry',
  'message'
] as const

export type SchedulingMemberStatus = typeof SCHEDULING_MEMBER_STATUSES[number]

export type SchedulingMemberKind = 'leader' | 'agent'

export type SchedulingInterventionAction = typeof SCHEDULING_INTERVENTION_ACTIONS[number]

export interface SchedulingMember {
  id: string
  role: RoleName
  name: string
  description: string
  kind: SchedulingMemberKind
  icon: string
  model: string
  status: SchedulingMemberStatus
  currentTask: string | null
  progress: number | null
}

export interface SchedulingEdge {
  id: string
  from: string
  to: string
  label: string
}

export interface SchedulingGraph {
  projectId: string
  leaderId: string
  members: SchedulingMember[]
  edges: SchedulingEdge[]
  updatedAt: string
  mode: 'memory'
}

export interface SchedulingIntervention {
  id: string
  action: SchedulingInterventionAction
  note: string
  createdAt: string
}

export interface SchedulingMemberDetail extends SchedulingMember {
  messages: UIMessage[]
  interventions: SchedulingIntervention[]
}

export interface SchedulingSharedData {
  projectId: string
  title: string
  genre: ProjectGenre | null
  status: ProjectStatus
  premise: string | null
  targetWords: number
  wordCount: number
  chapterCount: number
  volumeCount: number
  nodeCount: number
  nodeTypeCount: number
  levelCount: number
  validationRuleCount: number
}
