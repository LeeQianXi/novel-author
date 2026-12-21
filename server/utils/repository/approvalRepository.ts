/** 读取审批记录并处理审批决定。 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { InferColumnsDataTypes } from 'drizzle-orm'
import { CHECKER_APPROVAL_STATUSES, summarizeStatusCounts, USER_APPROVAL_STATUSES } from '#shared/utils/queue'
import { db } from '../../database/client.ts'
import { approval, chapter, novel, task } from '../../database/schema.ts'

const APPROVAL_SELECT = {
  id: approval.id,
  novelId: novel.externalId,
  taskId: approval.taskId,
  kind: approval.kind,
  title: approval.title,
  description: approval.description,
  source: approval.source,
  risk: approval.risk,
  evidence: approval.evidence,
  diff: approval.diff,
  status: approval.status,
  review: approval.review,
  createdAt: approval.createdAt,
  updatedAt: approval.updatedAt
}

/** 审批数据库记录类型。 */
type ApprovalRecord = InferColumnsDataTypes<typeof APPROVAL_SELECT>

/** 转换为审批 DTO。
 * @param row - 数据库记录
 */
function toApproval(row: ApprovalRecord): ApprovalDto {
  return {
    id: row.id,
    novelId: row.novelId,
    taskId: row.taskId,
    kind: row.kind as ApprovalKind,
    title: row.title,
    description: row.description,
    source: row.source,
    risk: row.risk as ApprovalRisk,
    evidence: row.evidence,
    diff: row.diff,
    status: row.status as ApprovalStatus,
    review: row.review,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString()
  }
}

/** 列出审批列表。
 * @param novelId - 项目 ID
 */
export async function listApprovals(novelId: string): Promise<ApprovalDto[]> {
  const rows = await db.select(APPROVAL_SELECT)
    .from(approval)
    .innerJoin(novel, eq(novel.id, approval.novelId))
    .where(eq(novel.externalId, novelId))
    .orderBy(asc(approval.createdAt), asc(approval.id))
  return rows.map(toApproval)
}

/** 获取单条审批。
 * @param novelId - 作品 ID
 * @param approvalId - 审批 ID
 */
export async function getApproval(novelId: string, approvalId: string): Promise<ApprovalDto | null> {
  const [row] = await db.select(APPROVAL_SELECT)
    .from(approval)
    .innerJoin(novel, eq(novel.id, approval.novelId))
    .where(and(eq(novel.externalId, novelId), eq(approval.id, approvalId)))
    .limit(1)
  return row ? toApproval(row) : null
}

/** 读取有界审批队列与状态汇总。
 * @param novelId - 作品 ID；为空时查询全部作品
 * @param scope - 队列类别
 * @param limit - 返回条数上限
 */
export async function listQueueApprovals(
  novelId: string | undefined,
  scope: 'checker' | 'user',
  limit: number
): Promise<QueueBucketDto<ApprovalDto, ApprovalStatus>> {
  const statuses = scope === 'checker' ? CHECKER_APPROVAL_STATUSES : USER_APPROVAL_STATUSES
  const conditions = [inArray(approval.status, [...statuses])]
  if (novelId) conditions.push(eq(novel.externalId, novelId))
  const where = and(...conditions)

  const [rows, countRows] = await Promise.all([
    db.select({
      ...APPROVAL_SELECT,
      novelTitle: novel.title
    })
      .from(approval)
      .innerJoin(novel, eq(novel.id, approval.novelId))
      .where(where)
      .orderBy(
        sql`case when ${approval.status} = 'running' then 0 when ${approval.status} in ('changes_requested', 'approved', 'rejected') then 2 else 1 end`,
        sql`case when ${approval.status} in ('changes_requested', 'approved', 'rejected') then ${approval.updatedAt} end desc nulls last`,
        sql`case when ${approval.status} in ('changes_requested', 'approved', 'rejected') then ${approval.createdAt} end desc nulls last`,
        sql`case when ${approval.status} not in ('changes_requested', 'approved', 'rejected') then ${approval.createdAt} end asc nulls last`,
        asc(approval.id)
      )
      .limit(limit),
    db.select({
      status: approval.status,
      count: sql<number>`count(*)::int`
    })
      .from(approval)
      .innerJoin(novel, eq(novel.id, approval.novelId))
      .where(where)
      .groupBy(approval.status)
  ])
  const { total, statusCounts } = summarizeStatusCounts<ApprovalStatus>(countRows)

  return {
    items: rows.map(row => ({
      ...toApproval(row),
      novelTitle: row.novelTitle
    })),
    total,
    statusCounts
  }
}

/** 处理审批审批。
 * @param id - ID
 * @param decision - decision
 */
export async function decideApproval(id: string, decision: ApprovalDecision) {
  return db.transaction(async (tx) => {
    const locked = await tx.select({
      novelId: approval.novelId,
      kind: approval.kind,
      diff: approval.diff
    })
      .from(approval)
      .where(and(eq(approval.id, id), eq(approval.status, 'pending')))
      .for('update')
    const current = locked[0]
    if (!current) {
      return false
    }
    if (decision === 'approved') {
      if (current.kind !== 'chapter_submit') {
        throw createError({ statusCode: 409, message: '此类变更尚无可验证的应用流程' })
      }
      const chapterId = current.diff.find(item => item.label === 'chapterId')?.value
      const revision = current.diff.find(item => item.label === 'revision')?.value
      if (!chapterId || !/^\d+$/.test(chapterId) || !revision) {
        throw createError({ statusCode: 409, message: '章节审查缺少版本依据' })
      }
      const applied = await tx.update(chapter)
        .set({ status: 'canon', updatedAt: sql`clock_timestamp()` })
        .where(and(
          eq(chapter.novelId, current.novelId),
          eq(chapter.id, Number(chapterId)),
          eq(chapter.status, 'draft'),
          sql`${chapter.updatedAt}::text = ${revision}`
        ))
        .returning({ id: chapter.id })
      if (!applied.length) {
        throw createError({ statusCode: 409, message: '章节版本已变化，请重新提交审查' })
      }
    }
    await tx.update(approval)
      .set({ status: decision, decidedAt: sql`now()`, updatedAt: sql`now()` })
      .where(eq(approval.id, id))
    return true
  })
}

/** 提交检查结论，并自动流转到用户审批队列或退回原任务重新入池。
 * @param input - 输入
 */
/** 提交检查结论的输入。 */
export interface CompleteApprovalReviewInput {
  /** 作品 ID。 */
  novelId: string
  /** 审批 ID。 */
  approvalId: string
  /** 是否通过。 */
  passed: boolean
  /** 检查结论。 */
  summary: string
}

export async function completeApprovalReview(input: CompleteApprovalReviewInput): Promise<ApprovalReviewResultDto> {
  return db.transaction(async (tx) => {
    const locked = await tx.select({
      novelId: approval.novelId,
      taskId: approval.taskId
    })
      .from(approval)
      .innerJoin(novel, eq(novel.id, approval.novelId))
      .where(and(
        eq(approval.id, input.approvalId),
        eq(novel.externalId, input.novelId),
        eq(approval.status, 'running')
      ))
      .for('update', { of: approval })
    const current = locked[0]
    if (!current) throw new Error('当前审批不可提交检查结论')
    if (input.passed) {
      await tx.update(approval)
        .set({
          status: 'pending',
          review: input.summary,
          checkedAt: sql`now()`,
          updatedAt: sql`now()`
        })
        .where(eq(approval.id, input.approvalId))
      return { id: input.approvalId, status: 'pending' as const }
    }
    await tx.update(approval)
      .set({
        status: 'changes_requested',
        review: input.summary,
        checkedAt: sql`now()`,
        updatedAt: sql`now()`
      })
      .where(eq(approval.id, input.approvalId))
    const requeued = await tx.update(task)
      .set({
        status: 'queued',
        progress: null,
        summary: '',
        brief: sql`case when btrim(brief) = '' then ${input.summary}
          else brief || E'\n\n检查意见：' || ${input.summary} end`,
        updatedAt: sql`now()`
      })
      .where(and(
        eq(task.novelId, current.novelId),
        eq(task.id, current.taskId),
        eq(task.status, 'done')
      ))
      .returning({ id: task.id })
    if (!requeued.length) throw new Error('原任务状态已变化，无法退回修改')
    return { id: input.approvalId, status: 'changes_requested' as const, taskId: current.taskId }
  })
}
