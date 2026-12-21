/** 管理工单及其关联章节。 */
import { createError } from 'h3'
import type { Goal, GoalStatus, GoalsData } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

/** 工单 Row的数据结构。 */
interface GoalRow {
  /** ID。 */
  id: number
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 章节ID。 */
  chapterId: number | null
  /** 模型。 */
  model: string | null
  /** 状态。 */
  status: string
  /** 摘要。 */
  summary: string
}
/** 工单 输入的数据结构。 */
interface GoalInput {
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 章节ID。 */
  chapterId: number | null
}

const GOAL_SELECT = `
  select g.id, g.title, g.description, g.chapter_id as "chapterId",
         g.model, g.status, g.summary
  from goal g
  join novel n on n.id = g.novel_id
`

/** 转换为工单。
 * @param row - 数据库记录
 */
function toGoal(row: GoalRow): Goal {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    chapterId: row.chapterId,
    model: row.model,
    status: row.status as GoalStatus,
    summary: row.summary
  }
}

/** 处理章节 Belongs To 项目。
 * @param projectId - 项目 ID
 * @param chapterId - 章节 ID
 */
async function chapterBelongsToProject(projectId: string, chapterId: number): Promise<boolean> {
  const result = await pool.query(
    `select 1
     from chapter c
     join novel n on n.id = c.novel_id
     where n.external_id = $1 and c.id = $2
     limit 1`,
    [projectId, chapterId]
  )
  return Boolean(result.rowCount)
}

/** 列出工单列表。
 * @param projectId - 项目 ID
 */
export async function listGoals(projectId: string): Promise<Goal[]> {
  const result = await pool.query<GoalRow>(
    `${GOAL_SELECT} where n.external_id = $1 order by g.id asc`,
    [projectId]
  )
  return result.rows.map(toGoal)
}

/** 获取工单。
 * @param projectId - 项目 ID
 * @param goalId - 工单 ID
 */
export async function getGoal(projectId: string, goalId: number): Promise<Goal | null> {
  const result = await pool.query<GoalRow>(
    `${GOAL_SELECT} where n.external_id = $1 and g.id = $2 limit 1`,
    [projectId, goalId]
  )
  return result.rows[0] ? toGoal(result.rows[0]) : null
}

/** 获取工单列表 数据。
 * @param projectId - 项目 ID
 */
export async function getGoalsData(
  projectId: string
): Promise<GoalsData> {
  return {
    goals: await listGoals(projectId),
    currentGoalId: null
  }
}

/** 创建工单。
 * @param projectId - 项目 ID
 * @param input - 输入
 */
export async function createGoal(projectId: string, input: GoalInput): Promise<Goal> {
  if (input.chapterId !== null && !(await chapterBelongsToProject(projectId, input.chapterId))) {
    throw createError({ statusCode: 400, statusMessage: '请选择当前作品内的章节' })
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novel = await client.query<{ novelId: number }>(
      'select id as "novelId" from novel where external_id = $1',
      [projectId]
    )
    const target = novel.rows[0]
    if (!target) throw createError({ statusCode: 404, statusMessage: '未找到小说' })
    const result = await client.query<GoalRow>(
      `insert into goal (novel_id, title, description, chapter_id)
       values ($1, $2, $3, $4)
       returning id, title, description, chapter_id as "chapterId", model, status, summary`,
      [target.novelId, input.title, input.description, input.chapterId]
    )
    const goal = result.rows[0]!
    await client.query('commit')
    return toGoal(goal)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 更新工单。
 * @param projectId - 项目 ID
 * @param goalId - 工单 ID
 * @param input - 输入
 */
export async function updateGoal(
  projectId: string,
  goalId: number,
  input: Partial<GoalInput>
): Promise<Goal | null> {
  const existing = await getGoal(projectId, goalId)
  if (!existing) {
    return null
  }
  if (existing.status !== 'queued') {
    throw createError({ statusCode: 409, statusMessage: '已提交的工单不能修改，请提交新工单' })
  }
  const next: GoalInput = {
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    chapterId: input.chapterId === undefined ? existing.chapterId : input.chapterId
  }
  if (next.chapterId !== null && !(await chapterBelongsToProject(projectId, next.chapterId))) {
    throw createError({ statusCode: 400, statusMessage: '请选择当前作品内的章节' })
  }
  const result = await pool.query<GoalRow>(
    `update goal g
     set title = $3, description = $4, chapter_id = $5, updated_at = now()
     from novel n
     where g.novel_id = n.id and n.external_id = $1 and g.id = $2
     returning g.id, g.title, g.description, g.chapter_id as "chapterId",
       g.model, g.status, g.summary`,
    [projectId, goalId, next.title, next.description, next.chapterId]
  )
  return result.rows[0] ? toGoal(result.rows[0]) : null
}

/** 完成目标规划。
 * @param projectId - 项目 ID
 * @param goalId - 工单 ID
 * @param summary - 规划摘要
 */
export async function completeGoal(
  projectId: string,
  goalId: number,
  summary: string
): Promise<boolean> {
  const result = await pool.query(
    `update goal g set status = 'done', summary = $3, updated_at = now()
     from novel n
     where g.novel_id = n.id and n.external_id = $1 and g.id = $2 and g.status = 'running'`,
    [projectId, goalId, summary]
  )
  return Boolean(result.rowCount)
}

/** 删除工单。
 * @param projectId - 项目 ID
 * @param goalId - 工单 ID
 */
export async function deleteGoal(projectId: string, goalId: number): Promise<boolean> {
  try {
    const result = await pool.query(
      `delete from goal g
       using novel n
       where g.novel_id = n.id and n.external_id = $1 and g.id = $2
       returning g.id`,
      [projectId, goalId]
    )
    return Boolean(result.rowCount)
  } catch (error) {
    if (
      error
      && typeof error === 'object'
      && 'code' in error
      && (error.code === '23001' || error.code === '23503')
    ) {
      throw createError({ statusCode: 409, statusMessage: '目标仍关联任务，请先处理任务' })
    }
    throw error
  }
}
