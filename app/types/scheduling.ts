/** 定义调度成员的数据类型或展示映射。 */
import type { UIMessage } from 'ai'
import type { ProjectGenre, ProjectStatus, RoleName } from './studio'

/** 调度 成员 STATUSES。 */
export const SCHEDULING_MEMBER_STATUSES = [
  'idle',
  'running',
  'waiting',
  'paused',
  'error'
] as const

/** 调度 INTERVENTION ACTIONS。 */
export const SCHEDULING_INTERVENTION_ACTIONS = [
  'interrupt',
  'pause',
  'resume',
  'retry',
  'message'
] as const

/** 调度 成员 状态的类型定义。 */
export type SchedulingMemberStatus = typeof SCHEDULING_MEMBER_STATUSES[number]

/** 调度 成员 种类的类型定义。 */
export type SchedulingMemberKind = 'leader' | 'agent'

/** 调度 成员 角色列表。 */
export const SCHEDULING_MEMBER_ROLES = [
  'lead_editor',
  'author',
  'continuity_reviewer',
  'state_extractor',
  'style_editor',
  'worldbuilding_manager'
] as const satisfies readonly RoleName[]

/** 调度 Intervention Action的类型定义。 */
export type SchedulingInterventionAction = typeof SCHEDULING_INTERVENTION_ACTIONS[number]

/** 调度视图中的角色状态与模型信息。 */
export interface SchedulingMember {
  /** ID。 */
  id: string
  /** 角色。 */
  role: RoleName
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 种类。 */
  kind: SchedulingMemberKind
  /** 图标。 */
  icon: string
  /** 模型。 */
  model: string
  /** 状态。 */
  status: SchedulingMemberStatus
  /** 当前任务。 */
  currentTask: string | null
  /** 进度。 */
  progress: number | null
}

/** 调度 Edge的数据结构。 */
export interface SchedulingEdge {
  /** ID。 */
  id: string
  /** 来源。 */
  from: string
  /** 目标位置。 */
  to: string
  /** 显示名称。 */
  label: string
}

/** 调度 Graph的数据结构。 */
export interface SchedulingGraph {
  /** 项目ID。 */
  projectId: string
  /** leaderID。 */
  leaderId: string
  /** 成员列表。 */
  members: SchedulingMember[]
  /** 连线列表。 */
  edges: SchedulingEdge[]
  /** 更新时间时间。 */
  updatedAt: string
  /** 运行模式。 */
  mode: 'database'
}

/** 调度 Intervention的数据结构。 */
export interface SchedulingIntervention {
  /** ID。 */
  id: string
  /** 动作。 */
  action: SchedulingInterventionAction
  /** 备注。 */
  note: string
  /** 创建时间时间。 */
  createdAt: string
}

/** 调度 通知 种类的类型定义。 */
export type SchedulingNoticeKind = 'soft-interrupt' | 'leader-report'

/** 调度 上下文 通知的数据结构。 */
export interface SchedulingContextNotice {
  /** ID。 */
  id: string
  /** 种类。 */
  kind: SchedulingNoticeKind
  /** 任务ID。 */
  taskId: string
  /** 任务标题。 */
  taskTitle: string
  /** 备注。 */
  note: string
  /** 来源名称。 */
  fromName?: string
}

/** 调度 成员 Detail的数据结构。 */
export interface SchedulingMemberDetail extends SchedulingMember {
  /** 消息列表。 */
  messages: UIMessage[]
  /** 干预记录。 */
  interventions: SchedulingIntervention[]
  /** 通知列表。 */
  notices: SchedulingContextNotice[]
}

/** 调度 Conversation的数据结构。 */
export interface SchedulingConversation {
  /** 任务ID。 */
  taskId: string | null
  /** 任务标题。 */
  taskTitle: string | null
  /** 工单ID。 */
  goalId: number | null
  /** 消息列表。 */
  messages: UIMessage[]
}

/** 调度 Shared 数据的数据结构。 */
export interface SchedulingSharedData {
  /** 项目ID。 */
  projectId: string
  /** 标题。 */
  title: string
  /** 题材。 */
  genre: ProjectGenre | null
  /** 状态。 */
  status: ProjectStatus
  /** 前情提要。 */
  premise: string | null
  /** target字数。 */
  targetWords: number
  /** 字数。 */
  wordCount: number
  /** 章节数。 */
  chapterCount: number
  /** 分卷数量。 */
  volumeCount: number
  /** 节点数量。 */
  nodeCount: number
  /** 节点类型数量。 */
  nodeTypeCount: number
  /** 层级数量。 */
  levelCount: number
  /** 校验规则数量。 */
  validationRuleCount: number
}
