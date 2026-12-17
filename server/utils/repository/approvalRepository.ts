/** 读取审批记录并处理审批决定。 */
import { createError } from 'h3'
import type { Approval, ApprovalDecision } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

/** 审批 Row的类型定义。 */
type ApprovalRow = Omit<Approval, 'createdAt'> & { createdAt: Date }

const select = `select a.id, n.external_id as "projectId", a.kind, a.title, a.description,
  a.source, a.risk, a.evidence, a.diff, a.status, a.created_at as "createdAt"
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
