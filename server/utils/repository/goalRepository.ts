/** 管理工单及其关联章节。 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { InferColumnsDataTypes } from 'drizzle-orm'
import { summarizeStatusCounts } from '#shared/utils/queue'
import { db } from '../../database/client.ts'
import { approval, chapter, goal, novel, task } from '../../database/schema.ts'
import { publishRealtimeEvent } from '../realtime.ts'

/** 工单创建输入。 */
interface CreateGoalInput {
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 章节ID。 */
  chapterId: number | null
}

const GOAL_SELECT = {
  id: goal.id,
  title: goal.title,
  description: goal.description,
  chapterId: goal.chapterId,
  status: goal.status,
  createdAt: goal.createdAt,
  updatedAt: goal.updatedAt,
  summary: goal.summary
}

/** 工单数据库记录类型。 */
type GoalRecord = InferColumnsDataTypes<typeof GOAL_SELECT>

/** 读取数据库错误的 PostgreSQL 错误码。
 * @param error - 错误信息
 */
function postgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error
  while (typeof current === 'object' && current !== null) {
    const record = current as { code?: unknown, cause?: unknown }
    if (typeof record.code === 'string') return record.code
    current = record.cause
  }
  return undefined
}

/** 转换为工单 DTO。
 * @param row - 数据库记录
 * @param novelId - 作品 ID
 */
function toGoal(row: GoalRecord, novelId: string): GoalDto {
  return {
    id: row.id,
    novelId,
    title: row.title,
    description: row.description,
    chapterId: row.chapterId,
    status: row.status as TaskStatus,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    summary: row.summary
  }
}

/** 处理章节 Belongs To 项目。
 * @param novelId - 项目 ID
 * @param chapterId - 章节 ID
 */
async function chapterBelongsToNovel(novelId: string, chapterId: number): Promise<boolean> {
  const rows = await db.select({ id: chapter.id })
    .from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .where(and(eq(novel.externalId, novelId), eq(chapter.id, chapterId)))
    .limit(1)
  return rows.length > 0
}

/** 列出工单列表。
 * @param novelId - 项目 ID
 */
export async function listGoals(novelId: string): Promise<GoalDto[]> {
  const rows = await db.select(GOAL_SELECT)
    .from(goal)
    .innerJoin(novel, eq(novel.id, goal.novelId))
    .where(eq(novel.externalId, novelId))
    .orderBy(asc(goal.createdAt), asc(goal.id))
  return rows.map(row => toGoal(row, novelId))
}

/** 读取有界工单队列与状态汇总。
 * @param novelId - 作品 ID；为空时查询全部作品
 * @param limit - 返回条数上限
 */
export async function listQueueGoals(
  novelId: string | undefined,
  limit: number
): Promise<QueueBucketDto<GoalDto, TaskStatus>> {
  const scope = novelId ? eq(novel.externalId, novelId) : undefined
  const itemBase = db.select({
    ...GOAL_SELECT,
    novelId: novel.externalId,
    novelTitle: novel.title,
    chapterTitle: chapter.title,
    taskCount: sql<number>`(select count(*)::int from ${task} where ${task.novelId} = ${goal.novelId} and ${task.goalId} = ${goal.id})`
  })
    .from(goal)
    .innerJoin(novel, eq(novel.id, goal.novelId))
    .leftJoin(chapter, and(eq(chapter.id, goal.chapterId), eq(chapter.novelId, goal.novelId)))
  const countBase = db.select({
    status: goal.status,
    count: sql<number>`count(*)::int`
  })
    .from(goal)
    .innerJoin(novel, eq(novel.id, goal.novelId))
  const [rows, countRows] = await Promise.all([
    (scope ? itemBase.where(scope) : itemBase)
      .orderBy(
        sql`case when ${goal.status} = 'running' then 0 when ${goal.status} in ('done', 'failed', 'cancelled') then 2 else 1 end`,
        sql`case when ${goal.status} in ('done', 'failed', 'cancelled') then ${goal.updatedAt} end desc nulls last`,
        sql`case when ${goal.status} in ('done', 'failed', 'cancelled') then ${goal.createdAt} end desc nulls last`,
        sql`case when ${goal.status} not in ('done', 'failed', 'cancelled') then ${goal.createdAt} end asc nulls last`,
        asc(goal.id)
      )
      .limit(limit),
    (scope ? countBase.where(scope) : countBase).groupBy(goal.status)
  ])
  const { total, statusCounts } = summarizeStatusCounts<TaskStatus>(countRows)

  return {
    items: rows.map(row => ({
      ...toGoal(row, row.novelId),
      novelTitle: row.novelTitle,
      chapterTitle: row.chapterTitle,
      hasTasks: row.taskCount > 0
    })),
    total,
    statusCounts
  }
}

/** 获取工单。
 * @param novelId - 项目 ID
 * @param goalId - 工单 ID
 */
export async function getGoal(novelId: string, goalId: number): Promise<GoalDto | null> {
  const rows = await db.select(GOAL_SELECT)
    .from(goal)
    .innerJoin(novel, eq(novel.id, goal.novelId))
    .where(and(eq(novel.externalId, novelId), eq(goal.id, goalId)))
    .limit(1)
  return rows[0] ? toGoal(rows[0], novelId) : null
}

/** 获取工单列表 数据。
 * @param novelId - 项目 ID
 */
export async function getGoalsData(
  novelId: string
): Promise<GoalsDto> {
  return {
    goals: await listGoals(novelId),
    currentGoalId: null
  }
}

/** 创建工单。
 * @param novelId - 项目 ID
 * @param input - 输入
 */
export async function createGoal(novelId: string, input: CreateGoalInput): Promise<GoalDto> {
  if (input.chapterId !== null && !(await chapterBelongsToNovel(novelId, input.chapterId))) {
    throw createError({ statusCode: 400, message: '请选择当前作品内的章节' })
  }
  const created = await db.transaction(async (tx) => {
    const target = await tx.select({ novelId: novel.id })
      .from(novel)
      .where(eq(novel.externalId, novelId))
      .limit(1)
    if (!target[0]) throw createError({ statusCode: 404, message: '未找到小说' })
    const result = await tx.insert(goal)
      .values({
        novelId: target[0].novelId,
        title: input.title,
        description: input.description,
        chapterId: input.chapterId
      })
      .returning(GOAL_SELECT)
    return toGoal(result[0]!, novelId)
  })
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'goal',
    entityId: created.id,
    action: 'created'
  })
  return created
}

/** 更新工单。
 * @param novelId - 项目 ID
 * @param goalId - 工单 ID
 * @param input - 输入
 */
export async function updateGoal(
  novelId: string,
  goalId: number,
  input: Partial<CreateGoalInput>
): Promise<GoalDto | null> {
  const existing = await getGoal(novelId, goalId)
  if (!existing) {
    return null
  }
  if (existing.status !== 'queued') {
    throw createError({ statusCode: 409, message: '已提交的工单不能修改，请提交新工单' })
  }
  const next: CreateGoalInput = {
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    chapterId: input.chapterId === undefined ? existing.chapterId : input.chapterId
  }
  if (next.chapterId !== null && !(await chapterBelongsToNovel(novelId, next.chapterId))) {
    throw createError({ statusCode: 400, message: '请选择当前作品内的章节' })
  }
  const result = await db.update(goal)
    .set({
      title: next.title,
      description: next.description,
      chapterId: next.chapterId,
      updatedAt: sql`now()`
    })
    .where(and(
      eq(goal.id, goalId),
      inArray(goal.novelId, db.select({ id: novel.id })
        .from(novel)
        .where(eq(novel.externalId, novelId)))
    ))
    .returning(GOAL_SELECT)
  if (!result[0]) {
    return null
  }
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'goal',
    entityId: goalId,
    action: 'updated'
  })
  return toGoal(result[0], novelId)
}

/** 完成目标规划。
 * @param novelId - 项目 ID
 * @param goalId - 工单 ID
 * @param summary - 规划摘要
 */
export async function completeGoal(
  novelId: string,
  goalId: number,
  summary: string
): Promise<boolean> {
  const result = await db.update(goal)
    .set({ status: 'done', summary, updatedAt: sql`now()` })
    .where(and(
      eq(goal.id, goalId),
      eq(goal.status, 'running'),
      inArray(goal.novelId, db.select({ id: novel.id })
        .from(novel)
        .where(eq(novel.externalId, novelId)))
    ))
    .returning({ id: goal.id })
  if (!result.length) {
    return false
  }
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'goal',
    entityId: goalId,
    action: 'completed'
  })
  return true
}

/** 取消目标时级联处理的标识。 */
export interface CancelGoalResult {
  /** 被取消的任务 ID。 */
  taskIds: string[]
  /** 被取消的检查审批 ID。 */
  approvalIds: string[]
}

/** 重试目标，将其重新放回规划队列。
 * @param novelId - 作品 ID
 * @param goalId - 目标 ID
 */
export async function retryGoal(novelId: string, goalId: number): Promise<void> {
  const result = await db.update(goal)
    .set({ status: 'queued', summary: '', updatedAt: sql`now()` })
    .where(and(
      eq(goal.id, goalId),
      inArray(goal.status, ['blocked', 'failed', 'cancelled']),
      inArray(goal.novelId, db.select({ id: novel.id })
        .from(novel)
        .where(eq(novel.externalId, novelId)))
    ))
    .returning({ id: goal.id })
  if (result.length > 0) {
    await publishRealtimeEvent({
      type: 'queues.changed',
      novelId,
      entity: 'goal',
      entityId: goalId,
      action: 'retried'
    })
    return
  }
  if (!(await getGoal(novelId, goalId))) {
    throw createError({ statusCode: 404, message: '未找到目标' })
  }
  throw createError({ statusCode: 409, message: '只有失败、中断或已取消的目标可以重试' })
}

/** 取消目标，并停止其未完成的任务与检查审批。
 * @param novelId - 作品 ID
 * @param goalId - 目标 ID
 */
export async function cancelGoal(novelId: string, goalId: number): Promise<CancelGoalResult> {
  const result = await db.transaction(async (tx) => {
    const [current] = await tx.select({ status: goal.status })
      .from(goal)
      .innerJoin(novel, eq(novel.id, goal.novelId))
      .where(and(eq(novel.externalId, novelId), eq(goal.id, goalId)))
      .for('update', { of: goal })
    if (!current) {
      throw createError({ statusCode: 404, message: '未找到目标' })
    }
    if (!['queued', 'running', 'blocked', 'paused'].includes(current.status)) {
      throw createError({ statusCode: 409, message: '只有未完成的目标可以取消' })
    }
    await tx.update(goal)
      .set({ status: 'cancelled', summary: '已人工取消', updatedAt: sql`now()` })
      .where(eq(goal.id, goalId))
    const cancelledTasks = await tx.update(task)
      .set({
        status: 'cancelled',
        progress: null,
        summary: '所属目标已取消',
        updatedAt: sql`now()`
      })
      .where(and(
        eq(task.goalId, goalId),
        inArray(task.status, ['queued', 'running', 'blocked', 'paused'])
      ))
      .returning({ id: task.id })
    const cancelledApprovals = await tx.update(approval)
      .set({
        status: 'rejected',
        review: '所属目标已取消',
        checkedAt: sql`now()`,
        updatedAt: sql`now()`
      })
      .where(and(
        inArray(approval.taskId, tx.select({ id: task.id })
          .from(task)
          .where(eq(task.goalId, goalId))),
        inArray(approval.status, ['queued', 'running', 'blocked'])
      ))
      .returning({ id: approval.id })
    return {
      taskIds: cancelledTasks.map(row => row.id),
      approvalIds: cancelledApprovals.map(row => row.id)
    }
  })
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId,
    entity: 'goal',
    entityId: goalId,
    action: 'cancelled'
  })
  return result
}

/** 删除工单。
 * @param novelId - 项目 ID
 * @param goalId - 工单 ID
 */
export async function deleteGoal(novelId: string, goalId: number): Promise<boolean> {
  try {
    const result = await db.delete(goal)
      .where(and(
        eq(goal.id, goalId),
        inArray(goal.novelId, db.select({ id: novel.id })
          .from(novel)
          .where(eq(novel.externalId, novelId)))
      ))
      .returning({ id: goal.id })
    if (!result.length) {
      return false
    }
    await publishRealtimeEvent({
      type: 'queues.changed',
      novelId,
      entity: 'goal',
      entityId: goalId,
      action: 'deleted'
    })
    return true
  } catch (error) {
    const code = postgresErrorCode(error)
    if (code === '23001' || code === '23503') {
      throw createError({ statusCode: 409, message: '目标仍关联任务，请先处理任务' })
    }
    throw error
  }
}
