/** 管理任务队列、任务状态和交接结果。 */
import { randomUUID } from 'node:crypto'
import type { RoleName, Task, TaskStatus } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

/** 任务查询返回的数据库记录。 */
interface TaskRow {
  /** ID。 */
  id: string
  /** 项目ID。 */
  projectId: string
  /** 工单ID。 */
  goalId: number
  /** 标题。 */
  title: string
  /** 角色。 */
  role: string
  /** 模型。 */
  model: string
  /** 状态。 */
  status: string
  /** 进度。 */
  progress: number | null
  /** 更新时间时间。 */
  updatedAt: Date | string
  /** 摘要。 */
  summary: string
}

/** 将任务加入角色队列所需的信息。 */
interface PushTaskInput {
  /** 项目ID。 */
  projectId: string
  /** 工单ID。 */
  goalId: number
  /** 标题。 */
  title: string
  /** 角色。 */
  role: RoleName
  /** 模型。 */
  model: string
  /** 任务交接说明。 */
  brief: string
}

const TASK_SELECT = `
  select t.id, n.external_id as "projectId", t.goal_id as "goalId",
         t.title, t.role, t.model, t.status, t.progress,
         t.updated_at as "updatedAt", t.summary
  from task t
  join novel n on n.id = t.novel_id
`

/** 格式化时间。
 * @param value - 值
 */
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

/** 转换为任务。
 * @param row - 数据库记录
 */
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

/** 列出项目 任务列表。
 * @param projectId - 项目 ID
 */
export async function listProjectTasks(projectId: string): Promise<Task[]> {
  const result = await pool.query<TaskRow>(
    `${TASK_SELECT} where n.external_id = $1 order by t.created_at desc, t.id desc`,
    [projectId]
  )
  return result.rows.map(toTask)
}

/** 查找活跃的 任务 For 角色。
 * @param projectId - 项目 ID
 * @param role - 角色
 */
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

/** 查找项目 任务。
 * @param projectId - 项目 ID
 * @param taskId - 任务 ID
 */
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

/** 写入项目 任务。
 * @param input - 输入
 */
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

/** 完成成员 任务。
 * @param projectId - 项目 ID
 * @param taskId - 任务 ID
 * @param role - 角色
 * @param summary - 摘要
 */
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
