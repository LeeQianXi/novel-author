/** 管理任务队列、任务状态和交接结果。 */
import { randomUUID } from 'node:crypto'
import { pool } from '../../database/client.ts'

/** 任务查询返回的数据库记录。 */
interface TaskRecord {
  /** ID。 */
  id: string
  /** 项目ID。 */
  novelId: string
  /** 工单ID。 */
  goalId: number
  /** 标题。 */
  title: string
  /** 模型。 */
  model: string | null
  /** 状态。 */
  status: string
  /** 进度。 */
  progress: number | null
  /** 更新时间时间。 */
  updatedAt: Date | string
  /** 摘要。 */
  summary: string
}

/** 将任务加入身份队列所需的信息。 */
interface CreateTaskInput {
  /** 项目ID。 */
  novelId: string
  /** 工单ID。 */
  goalId: number
  /** 标题。 */
  title: string
  /** 模型；排队时为空，由模型池领取时写入。 */
  model: string | null
  /** 任务交接说明。 */
  brief: string
}

const TASK_SELECT = `
  select t.id, n.external_id as "novelId", t.goal_id as "goalId",
         t.title, t.model, t.status, t.progress,
         t.updated_at as "updatedAt", t.summary
  from task t
  join novel n on n.id = t.novel_id
`

/** 转换为任务。
 * @param row - 数据库记录
 */
function toTask(row: TaskRecord): TaskDto {
  return {
    id: row.id,
    novelId: row.novelId,
    goalId: row.goalId,
    title: row.title,
    model: row.model,
    status: row.status as TaskStatus,
    progress: row.progress ?? undefined,
    updatedAt: new Date(row.updatedAt).toISOString(),
    summary: row.summary
  }
}

/** 列出项目 任务列表。
 * @param novelId - 项目 ID
 */
export async function listNovelTasks(novelId: string): Promise<TaskDto[]> {
  const result = await pool.query<TaskRecord>(
    `${TASK_SELECT} where n.external_id = $1 order by t.created_at desc, t.id desc`,
    [novelId]
  )
  return result.rows.map(toTask)
}

/** 查找项目 任务。
 * @param novelId - 项目 ID
 * @param taskId - 任务 ID
 */
export async function findNovelTask(
  novelId: string,
  taskId: string
): Promise<TaskDto | null> {
  const result = await pool.query<TaskRecord>(
    `${TASK_SELECT} where n.external_id = $1 and t.id = $2 limit 1`,
    [novelId, taskId]
  )
  return result.rows[0] ? toTask(result.rows[0]) : null
}

/** 写入项目 任务。
 * @param input - 输入
 */
export async function pushNovelTask(input: CreateTaskInput): Promise<TaskDto> {
  const taskId = `task-${randomUUID()}`
  const inserted = await pool.query<{ id: string }>(
    `insert into task (id, novel_id, goal_id, title, model, brief)
     select $1, n.id, $2, $3, $4, $6
     from novel n
     where n.external_id = $5
     returning id`,
    [taskId, input.goalId, input.title, input.model, input.novelId, input.brief]
  )
  if (!inserted.rows[0]) {
    throw new Error('未找到小说')
  }
  const task = await findNovelTask(input.novelId, taskId)
  if (!task) {
    throw new Error('任务写入失败')
  }
  return task
}

/** 完成任务。
 * @param novelId - 项目 ID
 * @param taskId - 任务 ID
 * @param summary - 摘要
 */
export async function completeTask(
  novelId: string,
  taskId: string,
  summary: string
): Promise<boolean> {
  const result = await pool.query(
    `update task t set status = 'done', progress = 100, summary = $3, updated_at = now()
     from novel n
     where t.novel_id = n.id and n.external_id = $1 and t.id = $2 and t.status = 'running'`,
    [novelId, taskId, summary]
  )
  return Boolean(result.rowCount)
}
