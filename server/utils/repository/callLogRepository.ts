/** 记录模型调用用量和耗时。 */
import { randomUUID } from 'node:crypto'
import { pool } from '../../database/client.ts'

/** 列出call Logs。 */
export async function listCallLogs(): Promise<CallLogDto[]> {
  const result = await pool.query<{
    /** ID。 */
    id: string
    novelId: string
    title: string | null
    identity: AgentIdentity
    model: string
    /** 输入Tokens。 */
    inputTokens: number
    outputTokens: number
    latencyMs: number
    success: boolean
    createdAt: Date
  }>(`
    select * from (
      select l.id, n.external_id as "novelId", g.title as title, 'planner'::text as identity, l.model,
        l.input_tokens as "inputTokens", l.output_tokens as "outputTokens",
        l.latency_ms as "latencyMs", l.success, l.created_at as "createdAt"
      from planner_call_log l
      join novel n on n.id = l.novel_id
      join goal g on g.novel_id = l.novel_id and g.id = l.goal_id
      union all
      select l.id, n.external_id, t.title, 'worker'::text, l.model,
        l.input_tokens, l.output_tokens, l.latency_ms, l.success, l.created_at
      from worker_call_log l
      join novel n on n.id = l.novel_id
      join task t on t.id = l.task_id
      union all
      select l.id, n.external_id, a.title, 'checker'::text, l.model,
        l.input_tokens, l.output_tokens, l.latency_ms, l.success, l.created_at
      from checker_call_log l
      join novel n on n.id = l.novel_id
      join approval a on a.id = l.approval_id
    ) logs
    order by logs."createdAt" desc
    limit 500`)
  return result.rows.map(row => ({
    id: row.id,
    novelId: row.novelId,
    title: row.title,
    identity: row.identity,
    model: row.model,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    latencyMs: row.latencyMs,
    success: row.success,
    createdAt: row.createdAt.toISOString()
  }))
}

/** 记录call。
 * @param input - 输入
 */
/** 记录模型调用的输入。 */
export interface RecordCallInput {
  /** 作品 ID。 */
  novelId: string
  identity: AgentIdentity
  goalId?: number | null
  taskId?: string | null
  approvalId?: string | null
  model: string
  providerId?: string | null
  modelId?: string | null
  /** 输入 Token 数。 */
  inputTokens: number
  outputTokens: number
  latencyMs: number
  success: boolean
}

export async function recordCall(input: RecordCallInput) {
  const common = [input.model, input.providerId ?? null, input.modelId ?? null,
    input.inputTokens, input.outputTokens, input.latencyMs, input.success]
  if (input.identity === 'planner') {
    if (input.goalId === undefined || input.goalId === null) throw new Error('规划者调用日志缺少目标 ID')
    await pool.query(
      `insert into planner_call_log
         (id, novel_id, goal_id, model, provider_id, model_id, input_tokens, output_tokens, latency_ms, success)
       select $1, id, $3, $4, $5, $6, $7, $8, $9, $10 from novel where external_id = $2`,
      [randomUUID(), input.novelId, input.goalId, ...common]
    )
    return
  }
  if (input.identity === 'worker') {
    if (!input.taskId) throw new Error('执行者调用日志缺少任务 ID')
    await pool.query(
      `insert into worker_call_log
         (id, novel_id, task_id, model, provider_id, model_id, input_tokens, output_tokens, latency_ms, success)
       select $1, id, $3, $4, $5, $6, $7, $8, $9, $10 from novel where external_id = $2`,
      [randomUUID(), input.novelId, input.taskId, ...common]
    )
    return
  }
  if (!input.approvalId) throw new Error('检查者调用日志缺少审批 ID')
  await pool.query(
    `insert into checker_call_log
       (id, novel_id, approval_id, model, provider_id, model_id, input_tokens, output_tokens, latency_ms, success)
     select $1, id, $3, $4, $5, $6, $7, $8, $9, $10 from novel where external_id = $2`,
    [randomUUID(), input.novelId, input.approvalId, ...common]
  )
}
