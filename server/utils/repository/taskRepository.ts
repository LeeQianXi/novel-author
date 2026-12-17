import { randomUUID } from 'node:crypto'
import type { RoleName, Task, TaskStatus } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

interface TaskRow {
  id: string
  projectId: string
  goalId: number
  title: string
  role: string
  model: string
  status: string
  progress: number | null
  updatedAt: Date | string
  summary: string
}

interface PushTaskInput {
  projectId: string
  goalId: number
  title: string
  role: RoleName
  model: string
  brief: string
}

const TASK_SELECT = `
  select t.id, n.external_id as "projectId", t.goal_id as "goalId",
         t.title, t.role, t.model, t.status, t.progress,
         t.updated_at as "updatedAt", t.summary
  from task t
  join novel n on n.id = t.novel_id
`

function formatTime(value: Date | string) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date(value))
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    projectId: row.projectId,
    goalId: row.goalId,
    title: row.title,
    role: row.role as RoleName,
    model: row.model,
    status: row.status as TaskStatus,
    progress: row.progress ?? undefined,
    updatedAt: formatTime(row.updatedAt),
    summary: row.summary
  }
}

export async function listProjectTasks(projectId: string): Promise<Task[]> {
  const result = await pool.query<TaskRow>(
    `${TASK_SELECT} where n.external_id = $1 order by t.created_at desc, t.id desc`,
    [projectId]
  )
  return result.rows.map(toTask)
}

export async function findActiveTaskForRole(
  projectId: string,
  role: RoleName
): Promise<Task | null> {
  const result = await pool.query<TaskRow>(
    `${TASK_SELECT}
     where n.external_id = $1 and t.role = $2 and t.status in ('queued', 'running', 'blocked', 'paused')
     order by case when t.status = 'running' then 0 else 1 end, t.created_at desc, t.id desc
     limit 1`,
    [projectId, role]
  )
  return result.rows[0] ? toTask(result.rows[0]) : null
}

export async function findProjectTask(
  projectId: string,
  taskId: string
): Promise<Task | null> {
  const result = await pool.query<TaskRow>(
    `${TASK_SELECT} where n.external_id = $1 and t.id = $2 limit 1`,
    [projectId, taskId]
  )
  return result.rows[0] ? toTask(result.rows[0]) : null
}

export async function pushProjectTask(input: PushTaskInput): Promise<Task> {
  const taskId = `task-${randomUUID()}`
  const inserted = await pool.query<{ id: string }>(
    `insert into task (id, novel_id, goal_id, title, role, model, brief)
     select $1, n.id, $2, $3, $4, $5, $7
     from novel n
     where n.external_id = $6
     returning id`,
    [taskId, input.goalId, input.title, input.role, input.model, input.projectId, input.brief]
  )
  if (!inserted.rows[0]) {
    throw new Error('未找到小说')
  }
  const task = await findProjectTask(input.projectId, taskId)
  if (!task) {
    throw new Error('任务写入失败')
  }
  return task
}

export async function completeMemberTask(
  projectId: string,
  taskId: string,
  role: RoleName,
  summary: string
): Promise<boolean> {
  const result = await pool.query(
    `with completed as (
       update task t set status = 'done', progress = 100, summary = $4, updated_at = now()
       from novel n
       where t.novel_id = n.id and n.external_id = $1 and t.id = $2 and t.role = $3
         and t.status = 'running'
       returning t.id, t.novel_id, t.role
     ), notification as (
       insert into scheduling_event (id, novel_id, member_id, task_id, kind, note, from_name)
       select $5, novel_id, 'lead_editor', id, 'leader-report', $4, role
       from completed where role <> 'lead_editor'
       returning id
     )
     select id from completed`,
    [projectId, taskId, role, summary, randomUUID()]
  )
  return Boolean(result.rowCount)
}
