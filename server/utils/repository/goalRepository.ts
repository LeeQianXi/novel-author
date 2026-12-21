/** 管理工单及其关联章节。 */
import { pool } from '../../database/client.ts'

/** 工单数据库记录类型。 */
interface GoalRecord {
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
/** 工单创建输入。 */
interface CreateGoalInput {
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
    model: row.model,
    status: row.status as TaskStatus,
    summary: row.summary
  }
}

/** 处理章节 Belongs To 项目。
 * @param novelId - 项目 ID
 * @param chapterId - 章节 ID
 */
async function chapterBelongsToNovel(novelId: string, chapterId: number): Promise<boolean> {
  const result = await pool.query(
    `select 1
     from chapter c
     join novel n on n.id = c.novel_id
     where n.external_id = $1 and c.id = $2
     limit 1`,
    [novelId, chapterId]
  )
  return Boolean(result.rowCount)
}

/** 列出工单列表。
 * @param novelId - 项目 ID
 */
export async function listGoals(novelId: string): Promise<GoalDto[]> {
  const result = await pool.query<GoalRecord>(
    `${GOAL_SELECT} where n.external_id = $1 order by g.id asc`,
    [novelId]
  )
  return result.rows.map(row => toGoal(row, novelId))
}

/** 获取工单。
 * @param novelId - 项目 ID
 * @param goalId - 工单 ID
 */
export async function getGoal(novelId: string, goalId: number): Promise<GoalDto | null> {
  const result = await pool.query<GoalRecord>(
    `${GOAL_SELECT} where n.external_id = $1 and g.id = $2 limit 1`,
    [novelId, goalId]
  )
  return result.rows[0] ? toGoal(result.rows[0], novelId) : null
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
    throw createError({ statusCode: 400, statusMessage: '请选择当前作品内的章节' })
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novel = await client.query<{ novelId: number }>(
      'select id as "novelId" from novel where external_id = $1',
      [novelId]
    )
    const target = novel.rows[0]
    if (!target) throw createError({ statusCode: 404, statusMessage: '未找到小说' })
    const result = await client.query<GoalRecord>(
      `insert into goal (novel_id, title, description, chapter_id)
       values ($1, $2, $3, $4)
       returning id, title, description, chapter_id as "chapterId", model, status, summary`,
      [target.novelId, input.title, input.description, input.chapterId]
    )
    const goal = result.rows[0]!
    await client.query('commit')
    return toGoal(goal, novelId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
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
    throw createError({ statusCode: 409, statusMessage: '已提交的工单不能修改，请提交新工单' })
  }
  const next: CreateGoalInput = {
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    chapterId: input.chapterId === undefined ? existing.chapterId : input.chapterId
  }
  if (next.chapterId !== null && !(await chapterBelongsToNovel(novelId, next.chapterId))) {
    throw createError({ statusCode: 400, statusMessage: '请选择当前作品内的章节' })
  }
  const result = await pool.query<GoalRecord>(
    `update goal g
     set title = $3, description = $4, chapter_id = $5, updated_at = now()
     from novel n
     where g.novel_id = n.id and n.external_id = $1 and g.id = $2
     returning g.id, g.title, g.description, g.chapter_id as "chapterId",
       g.model, g.status, g.summary`,
    [novelId, goalId, next.title, next.description, next.chapterId]
  )
  return result.rows[0] ? toGoal(result.rows[0], novelId) : null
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
  const result = await pool.query(
    `update goal g set status = 'done', summary = $3, updated_at = now()
     from novel n
     where g.novel_id = n.id and n.external_id = $1 and g.id = $2 and g.status = 'running'`,
    [novelId, goalId, summary]
  )
  return Boolean(result.rowCount)
}

/** 删除工单。
 * @param novelId - 项目 ID
 * @param goalId - 工单 ID
 */
export async function deleteGoal(novelId: string, goalId: number): Promise<boolean> {
  try {
    const result = await pool.query(
      `delete from goal g
       using novel n
       where g.novel_id = n.id and n.external_id = $1 and g.id = $2
       returning g.id`,
      [novelId, goalId]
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
