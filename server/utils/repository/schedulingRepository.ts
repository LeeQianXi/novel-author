/** 读取角色调度视图并记录调度事件。 */
import { randomUUID } from 'node:crypto'
import type {
  SchedulingGraph,
  SchedulingMember,
  SchedulingMemberDetail,
  SchedulingInterventionAction,
  SchedulingNoticeKind
} from '~/types/scheduling.ts'
import type { RoleName } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'
import { modelGlobalId } from '../modelCatalog.ts'
import { getRoleBindingByProjectRole } from './roleBindingRepository.ts'
import { findActiveTaskForRole } from './taskRepository.ts'
import { getConversationMessages } from './conversationRepository.ts'

const MEMBERS = [
  { role: 'lead_editor', name: 'Leader / 主编', description: '接收目标并决定调用哪些成员', kind: 'leader', icon: 'i-lucide-target' },
  { role: 'author', name: '作者', description: '按章节任务起草正文', kind: 'agent', icon: 'i-lucide-pen-line' },
  { role: 'continuity_reviewer', name: '连续性审校', description: '检查设定与前文一致性', kind: 'agent', icon: 'i-lucide-shield-check' },
  { role: 'state_extractor', name: '状态抽取', description: '抽取人物状态、关系与证据', kind: 'agent', icon: 'i-lucide-activity' },
  { role: 'style_editor', name: '风格编辑', description: '统一对白节奏与叙述视角', kind: 'agent', icon: 'i-lucide-feather' },
  { role: 'worldbuilding_manager', name: '设定管理', description: '提出世界观设定变更', kind: 'agent', icon: 'i-lucide-globe' }
] as const

/** 事件 Row的数据结构。 */
interface EventRow {
  /** ID。 */
  id: string
  /** 种类。 */
  kind: string
  /** 备注。 */
  note: string
  /** 任务ID。 */
  taskId: string | null
  /** 任务标题。 */
  taskTitle: string | null
  /** 来源名称。 */
  fromName: string | null
  /** 创建时间时间。 */
  createdAt: Date
  /** consumed时间。 */
  consumedAt: Date | null
}

/** 处理成员 Definition。
 * @param id - ID
 */
function memberDefinition(id: string) {
  return MEMBERS.find(member => member.role === id)
}

/** 获取成员。
 * @param projectId - 项目 ID
 * @param id - ID
 */
async function getMember(projectId: string, id: string): Promise<SchedulingMember | null> {
  const definition = memberDefinition(id)
  if (!definition) return null
  const [binding, task] = await Promise.all([
    getRoleBindingByProjectRole(projectId, definition.role),
    findActiveTaskForRole(projectId, definition.role)
  ])
  return {
    ...definition,
    id: definition.role,
    model: binding ? modelGlobalId(binding.primaryProviderId, binding.primaryModelId) : '',
    status: !task
      ? 'idle'
      : task.status === 'paused'
        ? 'paused'
        : task.status === 'blocked' || task.status === 'queued' ? 'waiting' : 'running',
    currentTask: task?.title ?? null,
    progress: task?.progress ?? null
  }
}

/** 列出事件列表。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 */
async function listEvents(projectId: string, memberId: string): Promise<EventRow[]> {
  const result = await pool.query<EventRow>(
    `select e.id, e.kind, e.note, e.task_id as "taskId", t.title as "taskTitle",
            e.from_name as "fromName", e.created_at as "createdAt", e.consumed_at as "consumedAt"
     from scheduling_event e join novel n on n.id = e.novel_id
     left join task t on t.id = e.task_id and t.novel_id = e.novel_id
     where n.external_id = $1 and e.member_id = $2
     order by e.created_at desc, e.id desc`, [projectId, memberId]
  )
  return result.rows
}

/** 获取调度 Graph。
 * @param projectId - 项目 ID
 */
export async function getSchedulingGraph(projectId: string): Promise<SchedulingGraph> {
  const members = (await Promise.all(MEMBERS.map(member => getMember(projectId, member.role))))
    .filter((member): member is SchedulingMember => member !== null)
  return {
    projectId, leaderId: 'lead_editor', members,
    edges: members.filter(member => member.kind === 'agent').map(member => ({
      id: `lead_editor->${member.id}`, from: 'lead_editor', to: member.id, label: '可调用'
    })),
    updatedAt: new Date().toISOString(), mode: 'database'
  }
}

/** 获取调度 成员 Detail。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 */
export async function getSchedulingMemberDetail(projectId: string, memberId: string): Promise<SchedulingMemberDetail | null> {
  const member = await getMember(projectId, memberId)
  if (!member) return null
  const [events, task] = await Promise.all([
    listEvents(projectId, memberId),
    findActiveTaskForRole(projectId, member.role)
  ])
  return {
    ...member,
    messages: task ? await getConversationMessages(task.id) : [],
    interventions: events.filter(e => ['interrupt', 'pause', 'resume', 'retry', 'message'].includes(e.kind))
      .map(e => ({ id: e.id, action: e.kind as SchedulingInterventionAction, note: e.note, createdAt: e.createdAt.toISOString() })),
    notices: events.filter(e => !e.consumedAt && e.taskId && ['soft-interrupt', 'leader-report'].includes(e.kind))
      .map(e => ({
        id: e.id, kind: e.kind as SchedulingNoticeKind, taskId: e.taskId!,
        taskTitle: e.taskTitle ?? '', note: e.note, fromName: e.fromName ?? undefined
      }))
  }
}

/** 调度 通知 输入的数据结构。 */
export interface SchedulingNoticeInput {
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

/** 写入调度 通知。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 * @param input - 输入
 */
export async function pushSchedulingNotice(projectId: string, memberId: string, input: SchedulingNoticeInput) {
  if (!memberDefinition(memberId)) return null
  await pool.query(
    `insert into scheduling_event (id, novel_id, member_id, task_id, kind, note, from_name)
     select $1, n.id, $3, t.id, $5, $6, $7 from novel n
     join task t on t.novel_id = n.id and t.id = $4
     where n.external_id = $2`,
    [randomUUID(), projectId, memberId, input.taskId, input.kind, input.note, input.fromName ?? null]
  )
  return getSchedulingMemberDetail(projectId, memberId)
}

/** 处理soft Interrupt 调度 成员。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 * @param taskId - 任务 ID
 * @param taskTitle - 任务 标题
 * @param note - 备注
 */
export async function softInterruptSchedulingMember(projectId: string, memberId: string, taskId: string, taskTitle: string, note: string) {
  return pushSchedulingNotice(projectId, memberId, { kind: 'soft-interrupt', taskId, taskTitle, note })
}

/** 清除调度 通知列表。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 * @param ids - ID 列表
 */
export async function clearSchedulingNotices(projectId: string, memberId: string, ids: string[]) {
  await pool.query(
    `update scheduling_event e set consumed_at = now() from novel n
     where e.novel_id = n.id and n.external_id = $1 and e.member_id = $2
       and e.kind in ('soft-interrupt', 'leader-report') and e.consumed_at is null and e.id = any($3::text[])`,
    [projectId, memberId, ids]
  )
}

/** 应用调度 Intervention。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 * @param action - 动作
 * @param note - 备注
 */
export async function applySchedulingIntervention(
  projectId: string, memberId: string, action: SchedulingInterventionAction, note?: string
) {
  if (!memberDefinition(memberId)) return null
  const task = await findActiveTaskForRole(projectId, memberId as RoleName)
  const client = await pool.connect()
  try {
    await client.query('begin')
    if (task) {
      const status = action === 'interrupt'
        ? 'cancelled'
        : action === 'pause'
          ? 'paused'
          : action === 'resume' ? 'queued' : action === 'retry' ? 'queued' : null
      if (status) {
        await client.query(
          `update task set status = $2, progress = case when $2 = 'queued' then 0 else progress end,
           updated_at = now() where id = $1`, [task.id, status]
        )
      }
    }
    await client.query(
      `insert into scheduling_event (id, novel_id, member_id, task_id, kind, note)
       select $1, id, $3, $4, $5, $6 from novel where external_id = $2`,
      [randomUUID(), projectId, memberId, task?.id ?? null, action, note?.trim() || action]
    )
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
  return getSchedulingMemberDetail(projectId, memberId)
}
