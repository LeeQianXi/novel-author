/** 记录模型调用用量和耗时。 */
import { randomUUID } from 'node:crypto'
import type { CallLog, RoleName } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

/** 列出call Logs。 */
export async function listCallLogs(): Promise<CallLog[]> {
  const result = await pool.query<{
    /** ID。 */
    id: string, projectId: string, title: string | null, role: RoleName, model: string
    /** 输入Tokens。 */
    inputTokens: number, outputTokens: number, latencyMs: number, success: boolean, createdAt: Date
  }>(`select l.id, n.external_id as "projectId", t.title, l.role, l.model,
      l.input_tokens as "inputTokens", l.output_tokens as "outputTokens",
      l.latency_ms as "latencyMs", l.success, l.created_at as "createdAt"
    from call_log l join novel n on n.id = l.novel_id
    left join task t on t.id = l.task_id order by l.created_at desc limit 500`)
  return result.rows.map(row => ({
    id: row.id, projectId: row.projectId, role: row.role, model: row.model,
    time: row.createdAt.toISOString(), task: row.title ?? '成员对话',
    tokens: `${row.inputTokens} / ${row.outputTokens}`, latency: `${row.latencyMs} ms`, success: row.success
  }))
}

/** 记录call。
 * @param input - 输入
 */
export async function recordCall(input: {
  /** 项目ID。 */
  projectId: string, taskId: string | null, role: RoleName, model: string
  /** 输入Tokens。 */
  inputTokens: number, outputTokens: number, latencyMs: number, success: boolean
}) {
  await pool.query(
    `insert into call_log (id, novel_id, task_id, role, model, input_tokens, output_tokens, latency_ms, success)
     select $1, id, $3, $4, $5, $6, $7, $8, $9 from novel where external_id = $2`,
    [randomUUID(), input.projectId, input.taskId, input.role, input.model,
      input.inputTokens, input.outputTokens, input.latencyMs, input.success]
  )
}
