/** 读取审批记录并处理审批决定。 */
import { createError } from 'h3'
import type { Approval, ApprovalDecision } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

/** 审批 Row的类型定义。 */
type ApprovalRow = Omit<Approval, 'createdAt'> & { createdAt: Date }

const select = `select a.id, n.external_id as "projectId", a.task_id as "taskId",
  a.kind, a.title, a.description, a.source, a.risk, a.evidence, a.diff,
  a.model, a.status, a.review, a.created_at as "createdAt"
  from approval a join novel n on n.id = a.novel_id`

/** 列出审批列表。
 * @param projectId - 项目 ID
 */
export async function listApprovals(projectId: string): Promise<Approval[]> {
  const result = await pool.query<ApprovalRow>(
    `${select} where n.external_id = $1 order by a.created_at desc, a.id`, [projectId]
  )
  return result.rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }))
}

/** 处理审批审批。
 * @param id - ID
 * @param decision - decision
 */
export async function decideApproval(id: string, decision: ApprovalDecision) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const locked = await client.query<{ novelId: number, kind: string, diff: Approval['diff'] }>(
      `select novel_id as "novelId", kind, diff from approval
       where id = $1 and status = 'pending' for update`, [id]
    )
    const approval = locked.rows[0]
    if (!approval) {
      await client.query('rollback')
      return false
    }
    if (decision === 'approved') {
      if (approval.kind !== 'chapter_submit') {
        throw createError({ statusCode: 409, statusMessage: '此类变更尚无可验证的应用流程' })
      }
      const chapterId = approval.diff.find(item => item.label === 'chapterId')?.value
      const revision = approval.diff.find(item => item.label === 'revision')?.value
      if (!chapterId || !/^\d+$/.test(chapterId) || !revision) {
        throw createError({ statusCode: 409, statusMessage: '章节审查缺少版本依据' })
      }
      const applied = await client.query(
        `update chapter set status = 'canon', updated_at = clock_timestamp()
         where novel_id = $1 and id = $2 and status = 'draft' and updated_at::text = $3
         returning id`, [approval.novelId, chapterId, revision]
      )
      if (!applied.rowCount) {
        throw createError({ statusCode: 409, statusMessage: '章节版本已变化，请重新提交审查' })
      }
    }
    await client.query(
      'update approval set status = $2, decided_at = now(), updated_at = now() where id = $1',
      [id, decision]
    )
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 提交检查结论，并自动流转到用户审批队列或退回原任务重新入池。
 * @param input - 输入
 */
export async function completeApprovalReview(input: {
  /** 项目ID。 */
  projectId: string
  /** 审批ID。 */
  approvalId: string
  /** 是否通过。 */
  passed: boolean
  /** 检查结论。 */
  summary: string
}): Promise<{ id: string, status: 'pending' | 'changes_requested', taskId?: string }> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const locked = await client.query<{ novelId: number, taskId: string }>(
      `select a.novel_id as "novelId", a.task_id as "taskId"
       from approval a join novel n on n.id = a.novel_id
       where a.id = $1 and n.external_id = $2 and a.status = 'running'
       for update of a`,
      [input.approvalId, input.projectId]
    )
    const approval = locked.rows[0]
    if (!approval) throw new Error('当前审批不可提交检查结论')
    if (input.passed) {
      await client.query(
        `update approval set status = 'pending', review = $2, checked_at = now(), updated_at = now()
         where id = $1`,
        [input.approvalId, input.summary]
      )
      await client.query('commit')
      return { id: input.approvalId, status: 'pending' }
    }
    await client.query(
      `update approval set status = 'changes_requested', review = $2, checked_at = now(), updated_at = now()
       where id = $1`,
      [input.approvalId, input.summary]
    )
    const requeued = await client.query(
      `update task
       set status = 'queued', model = null, provider_id = null, model_id = null,
           progress = null, summary = '',
           brief = case when btrim(brief) = '' then $3 else brief || E'\n\n检查意见：' || $3 end,
           updated_at = now()
       where novel_id = $1 and id = $2 and status = 'done'`,
      [approval.novelId, approval.taskId, input.summary]
    )
    if (!requeued.rowCount) throw new Error('原任务状态已变化，无法退回修改')
    await client.query('commit')
    return { id: input.approvalId, status: 'changes_requested', taskId: approval.taskId }
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
