/** 管理任务队列、任务状态和交接结果。 */
import { randomUUID } from 'node:crypto'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { db } from '../../database/client.ts'
import { novel, task } from '../../database/schema.ts'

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
  /** 任务交接说明。 */
  brief: string
}

const TASK_SELECT = {
  id: task.id,
  novelId: novel.externalId,
  goalId: task.goalId,
  title: task.title,
  status: task.status,
  progress: task.progress,
  updatedAt: task.updatedAt,
  summary: task.summary
}

/** 转换为任务。
 * @param row - 数据库记录
 */
function toTask(row: TaskRecord): TaskDto {
  return {
    id: row.id,
    novelId: row.novelId,
    goalId: row.goalId,
    title: row.title,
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
  const rows = await db.select(TASK_SELECT)
    .from(task)
    .innerJoin(novel, eq(novel.id, task.novelId))
    .where(eq(novel.externalId, novelId))
    .orderBy(desc(task.createdAt), desc(task.id))
  return rows.map(toTask)
}

/** 查找项目 任务。
 * @param novelId - 项目 ID
 * @param taskId - 任务 ID
 */
export async function findNovelTask(
  novelId: string,
  taskId: string
): Promise<TaskDto | null> {
  const rows = await db.select(TASK_SELECT)
    .from(task)
    .innerJoin(novel, eq(novel.id, task.novelId))
    .where(and(eq(novel.externalId, novelId), eq(task.id, taskId)))
    .limit(1)
  return rows[0] ? toTask(rows[0]) : null
}

/** 写入项目 任务。
 * @param input - 输入
 */
export async function pushNovelTask(input: CreateTaskInput): Promise<TaskDto> {
  const target = await db.select({ id: novel.id })
    .from(novel)
    .where(eq(novel.externalId, input.novelId))
    .limit(1)
  if (!target[0]) {
    throw new Error('未找到小说')
  }
  const taskId = `task-${randomUUID()}`
  const inserted = await db.insert(task)
    .values({
      id: taskId,
      novelId: target[0].id,
      goalId: input.goalId,
      title: input.title,
      brief: input.brief
    })
    .returning({ id: task.id })
  if (!inserted[0]) {
    throw new Error('未找到小说')
  }
  const created = await findNovelTask(input.novelId, taskId)
  if (!created) {
    throw new Error('任务写入失败')
  }
  return created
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
  const result = await db.update(task)
    .set({
      status: 'done',
      progress: 100,
      summary,
      updatedAt: sql`now()`
    })
    .where(and(
      eq(task.id, taskId),
      eq(task.status, 'running'),
      inArray(task.novelId, db.select({ id: novel.id })
        .from(novel)
        .where(eq(novel.externalId, novelId)))
    ))
    .returning({ id: task.id })
  return result.length > 0
}
