/** 管理任务队列、任务状态和交接结果。 */
import { randomUUID } from 'node:crypto'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { InferColumnsDataTypes } from 'drizzle-orm'
import { summarizeStatusCounts } from '#shared/utils/queue'
import { db } from '../../database/client.ts'
import { approval, chapter, goal, novel, task } from '../../database/schema.ts'
import { publishRealtimeEvent } from '../realtime.ts'

/** 将任务加入身份队列所需的信息。 */
interface CreateTaskInput {
  /** 项目ID。 */
  novelId: string
  /** 工单ID。 */
  goalId?: number | null
  /** 章节ID。 */
  chapterId?: number | null
  /** 标题。 */
  title: string
  /** 任务交接说明。 */
  brief: string
}

const TASK_SELECT = {
  id: task.id,
  novelId: novel.externalId,
  goalId: task.goalId,
  chapterId: task.chapterId,
  title: task.title,
  status: task.status,
  progress: task.progress,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
  summary: task.summary
}

/** 任务查询返回的数据库记录。 */
type TaskRecord = InferColumnsDataTypes<typeof TASK_SELECT>

/** 转换为任务。
 * @param row - 数据库记录
 */
function toTask(row: TaskRecord): TaskDto {
  return {
    id: row.id,
    novelId: row.novelId,
    goalId: row.goalId,
    chapterId: row.chapterId,
    title: row.title,
    status: row.status as TaskStatus,
    progress: row.progress ?? undefined,
    createdAt: new Date(row.createdAt).toISOString(),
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
    .orderBy(asc(task.createdAt), asc(task.id))
  return rows.map(toTask)
}

/** 读取有界任务队列与状态汇总。
 * @param novelId - 作品 ID；为空时查询全部作品
 * @param limit - 返回条数上限
 */
export async function listQueueTasks(
  novelId: string | undefined,
  limit: number
): Promise<QueueBucketDto<TaskDto, TaskStatus>> {
  const scope = novelId ? eq(novel.externalId, novelId) : undefined
  const itemBase = db.select({
    ...TASK_SELECT,
    novelTitle: novel.title,
    goalTitle: goal.title,
    chapterTitle: chapter.title
  })
    .from(task)
    .innerJoin(novel, eq(novel.id, task.novelId))
    .leftJoin(goal, and(eq(goal.id, task.goalId), eq(goal.novelId, task.novelId)))
    .leftJoin(chapter, and(eq(chapter.id, task.chapterId), eq(chapter.novelId, task.novelId)))
  const countBase = db.select({
    status: task.status,
    count: sql<number>`count(*)::int`
  })
    .from(task)
    .innerJoin(novel, eq(novel.id, task.novelId))
  const [rows, countRows] = await Promise.all([
    (scope ? itemBase.where(scope) : itemBase)
      .orderBy(
        sql`case when ${task.status} = 'running' then 0 when ${task.status} in ('done', 'failed', 'cancelled') then 2 else 1 end`,
        sql`case when ${task.status} in ('done', 'failed', 'cancelled') then ${task.updatedAt} end desc nulls last`,
        sql`case when ${task.status} in ('done', 'failed', 'cancelled') then ${task.createdAt} end desc nulls last`,
        sql`case when ${task.status} not in ('done', 'failed', 'cancelled') then ${task.createdAt} end asc nulls last`,
        asc(task.id)
      )
      .limit(limit),
    (scope ? countBase.where(scope) : countBase).groupBy(task.status)
  ])
  const { total, statusCounts } = summarizeStatusCounts<TaskStatus>(countRows)

  return {
    items: rows.map(row => ({
      ...toTask(row),
      novelTitle: row.novelTitle,
      goalTitle: row.goalTitle,
      chapterTitle: row.chapterTitle
    })),
    total,
    statusCounts
  }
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
    throw createError({ statusCode: 404, message: '未找到小说' })
  }
  const novelRowId = target[0].id
  let goalId: number | null = null
  let chapterId: number | null = input.chapterId ?? null
  if (input.goalId != null) {
    const [targetGoal] = await db.select({ id: goal.id, chapterId: goal.chapterId })
      .from(goal)
      .where(and(eq(goal.novelId, novelRowId), eq(goal.id, input.goalId)))
      .limit(1)
    if (!targetGoal) {
      throw createError({ statusCode: 404, message: '未找到工单' })
    }
    goalId = targetGoal.id
    if (chapterId === null) {
      chapterId = targetGoal.chapterId
    }
  }
  if (chapterId !== null) {
    const [targetChapter] = await db.select({ id: chapter.id })
      .from(chapter)
      .where(and(eq(chapter.novelId, novelRowId), eq(chapter.id, chapterId)))
      .limit(1)
    if (!targetChapter) {
      throw createError({ statusCode: 404, message: '未找到章节' })
    }
  }
  const taskId = `task-${randomUUID()}`
  const inserted = await db.insert(task)
    .values({
      id: taskId,
      novelId: novelRowId,
      goalId,
      chapterId,
      title: input.title,
      brief: input.brief
    })
    .returning({ id: task.id })
  if (!inserted[0]) {
    throw createError({ statusCode: 500, message: '任务写入失败' })
  }
  const created = await findNovelTask(input.novelId, taskId)
  if (!created) {
    throw createError({ statusCode: 500, message: '任务写入失败' })
  }
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId: input.novelId,
    entity: 'task',
    entityId: created.id,
    action: 'created'
  })
  return created
}

/** 取消任务时级联处理的标识。 */
export interface CancelTaskResult {
  /** 被取消的检查审批 ID。 */
  approvalIds: string[]
}

/** 重试任务，将其重新放回执行队列。
 * @param novelId - 作品 ID
 * @param taskId - 任务 ID
 */
export async function retryTask(novelId: string, taskId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [current] = await tx.select({
      status: task.status,
      goalStatus: goal.status
    })
      .from(task)
      .innerJoin(novel, eq(novel.id, task.novelId))
      .leftJoin(goal, and(eq(goal.id, task.goalId), eq(goal.novelId, task.novelId)))
      .where(and(eq(novel.externalId, novelId), eq(task.id, taskId)))
      .for('update', { of: task })
    if (!current) {
      throw createError({ statusCode: 404, message: '未找到任务' })
    }
    if (!['blocked', 'failed', 'cancelled'].includes(current.status)) {
      throw createError({ statusCode: 409, message: '只有失败、中断或已取消的任务可以重试' })
    }
    if (current.goalStatus === 'cancelled') {
      throw createError({ statusCode: 409, message: '所属目标已取消，请先重试目标' })
    }
    await tx.update(task)
      .set({ status: 'queued', progress: null, summary: '', updatedAt: sql`now()` })
      .where(eq(task.id, taskId))
    // 任务重试后旧检查申请对应的是上次执行，保留记录但不再允许重试复用。
    await tx.update(approval)
      .set({
        status: 'rejected',
        review: '所属任务已重试，原检查申请作废',
        checkedAt: sql`now()`,
        updatedAt: sql`now()`
      })
      .where(and(eq(approval.taskId, taskId), eq(approval.status, 'blocked')))
  })
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'task',
    entityId: taskId,
    action: 'retried'
  })
}

/** 取消任务，并停止其进行中的检查审批。
 * @param novelId - 作品 ID
 * @param taskId - 任务 ID
 */
export async function cancelTask(novelId: string, taskId: string): Promise<CancelTaskResult> {
  const result = await db.transaction(async (tx) => {
    const [current] = await tx.select({ status: task.status })
      .from(task)
      .innerJoin(novel, eq(novel.id, task.novelId))
      .where(and(eq(novel.externalId, novelId), eq(task.id, taskId)))
      .for('update', { of: task })
    if (!current) {
      throw createError({ statusCode: 404, message: '未找到任务' })
    }
    if (!['queued', 'running', 'blocked', 'paused'].includes(current.status)) {
      throw createError({ statusCode: 409, message: '只有未完成的任务可以取消' })
    }
    await tx.update(task)
      .set({
        status: 'cancelled',
        progress: null,
        summary: '已人工取消',
        updatedAt: sql`now()`
      })
      .where(eq(task.id, taskId))
    const cancelledApprovals = await tx.update(approval)
      .set({
        status: 'rejected',
        review: '所属任务已取消',
        checkedAt: sql`now()`,
        updatedAt: sql`now()`
      })
      .where(and(
        eq(approval.taskId, taskId),
        inArray(approval.status, ['queued', 'running', 'blocked'])
      ))
      .returning({ id: approval.id })
    return { approvalIds: cancelledApprovals.map(row => row.id) }
  })
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'task',
    entityId: taskId,
    action: 'cancelled'
  })
  return result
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
  if (!result.length) {
    return false
  }
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'task',
    entityId: taskId,
    action: 'completed'
  })
  return true
}
