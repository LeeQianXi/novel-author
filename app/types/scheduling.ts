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

export const SCHEDULING_MEMBER_ROLES = [
  'lead_editor',
  'author',
  'continuity_reviewer',
  'state_extractor',
  'style_editor',
  'worldbuilding_manager'
] as const satisfies readonly RoleName[]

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
  mode: 'database'
}

export interface SchedulingIntervention {
  id: string
  action: SchedulingInterventionAction
  note: string
  createdAt: string
}

export type SchedulingNoticeKind = 'soft-interrupt' | 'leader-report'

export interface SchedulingContextNotice {
  id: string
  kind: SchedulingNoticeKind
  taskId: string
  taskTitle: string
  note: string
  fromName?: string
}

export interface SchedulingMemberDetail extends SchedulingMember {
  messages: UIMessage[]
  interventions: SchedulingIntervention[]
  notices: SchedulingContextNotice[]
}

export interface SchedulingConversation {
  taskId: string | null
  taskTitle: string | null
  goalId: number | null
  messages: UIMessage[]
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
