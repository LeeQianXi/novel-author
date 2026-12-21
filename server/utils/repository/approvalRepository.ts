/** 读取审批记录并处理审批决定。 */
import { and, asc, desc, eq, sql } from 'drizzle-orm'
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
  createdAt: approval.createdAt
}

/** 列出审批列表。
 * @param novelId - 项目 ID
 */
export async function listApprovals(novelId: string): Promise<ApprovalDto[]> {
  const rows = await db.select(APPROVAL_SELECT)
    .from(approval)
    .innerJoin(novel, eq(novel.id, approval.novelId))
    .where(eq(novel.externalId, novelId))
    .orderBy(desc(approval.createdAt), asc(approval.id))
  return rows.map(row => ({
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
    createdAt: row.createdAt.toISOString()
  }))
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
