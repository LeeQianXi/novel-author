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

interface EventRow {
  id: string
  kind: string
  note: string
  taskId: string | null
  taskTitle: string | null
  fromName: string | null
  createdAt: Date
  consumedAt: Date | null
}

function memberDefinition(id: string) {
  return MEMBERS.find(member => member.role === id)
}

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

export interface SchedulingNoticeInput {
  kind: SchedulingNoticeKind
  taskId: string
  taskTitle: string
  note: string
  fromName?: string
}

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

export async function softInterruptSchedulingMember(projectId: string, memberId: string, taskId: string, taskTitle: string, note: string) {
  return pushSchedulingNotice(projectId, memberId, { kind: 'soft-interrupt', taskId, taskTitle, note })
}

export async function clearSchedulingNotices(projectId: string, memberId: string, ids: string[]) {
  await pool.query(
    `update scheduling_event e set consumed_at = now() from novel n
     where e.novel_id = n.id and n.external_id = $1 and e.member_id = $2
       and e.kind in ('soft-interrupt', 'leader-report') and e.consumed_at is null and e.id = any($3::text[])`,
    [projectId, memberId, ids]
  )
}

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
