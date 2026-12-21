/** 记录模型调用用量和耗时。 */
import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../database/client.ts'
import {
  approval,
  checkerCallLog,
  goal,
  novel,
  plannerCallLog,
  task,
  workerCallLog
} from '../../database/schema.ts'

/** 列出call Logs。 */
export async function listCallLogs(): Promise<CallLogDto[]> {
  const plannerLogs = db.select({
    id: plannerCallLog.id,
    novelId: novel.externalId,
    title: goal.title,
    identity: sql<AgentIdentity>`'planner'`.as('identity'),
    model: plannerCallLog.model,
    inputTokens: plannerCallLog.inputTokens,
    outputTokens: plannerCallLog.outputTokens,
    latencyMs: plannerCallLog.latencyMs,
    success: plannerCallLog.success,
    createdAt: plannerCallLog.createdAt
  })
    .from(plannerCallLog)
    .innerJoin(novel, eq(novel.id, plannerCallLog.novelId))
    .innerJoin(goal, and(eq(goal.novelId, plannerCallLog.novelId), eq(goal.id, plannerCallLog.goalId)))

  const workerLogs = db.select({
    id: workerCallLog.id,
    novelId: novel.externalId,
    title: task.title,
    identity: sql<AgentIdentity>`'worker'`.as('identity'),
    model: workerCallLog.model,
    inputTokens: workerCallLog.inputTokens,
    outputTokens: workerCallLog.outputTokens,
    latencyMs: workerCallLog.latencyMs,
    success: workerCallLog.success,
    createdAt: workerCallLog.createdAt
  })
    .from(workerCallLog)
    .innerJoin(novel, eq(novel.id, workerCallLog.novelId))
    .innerJoin(task, eq(task.id, workerCallLog.taskId))

  const checkerLogs = db.select({
    id: checkerCallLog.id,
    novelId: novel.externalId,
    title: approval.title,
    identity: sql<AgentIdentity>`'checker'`.as('identity'),
    model: checkerCallLog.model,
    inputTokens: checkerCallLog.inputTokens,
    outputTokens: checkerCallLog.outputTokens,
    latencyMs: checkerCallLog.latencyMs,
    success: checkerCallLog.success,
    createdAt: checkerCallLog.createdAt
  })
    .from(checkerCallLog)
    .innerJoin(novel, eq(novel.id, checkerCallLog.novelId))
    .innerJoin(approval, eq(approval.id, checkerCallLog.approvalId))

  const logs = plannerLogs
    .unionAll(workerLogs)
    .unionAll(checkerLogs)
    .as('logs')
  const rows = await db.select()
    .from(logs)
    .orderBy(desc(logs.createdAt))
    .limit(500)
  return rows.map(row => ({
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
  if (input.identity === 'planner' && (input.goalId === undefined || input.goalId === null)) {
    throw new Error('规划者调用日志缺少目标 ID')
  }
  if (input.identity === 'worker' && !input.taskId) {
    throw new Error('执行者调用日志缺少任务 ID')
  }
  if (input.identity === 'checker' && !input.approvalId) {
    throw new Error('检查者调用日志缺少审批 ID')
  }
  const target = await db.select({ id: novel.id })
    .from(novel)
    .where(eq(novel.externalId, input.novelId))
    .limit(1)
  if (!target[0]) return
  const common = {
    novelId: target[0].id,
    model: input.model,
    providerId: input.providerId ?? null,
    modelId: input.modelId ?? null,
    inputTokens: input.inputTokens,
    outputTokens: input.outputTokens,
    latencyMs: input.latencyMs,
    success: input.success
  }
  if (input.identity === 'planner') {
    await db.insert(plannerCallLog).values({
      id: randomUUID(),
      ...common,
      goalId: input.goalId!
    })
    return
  }
  if (input.identity === 'worker') {
    await db.insert(workerCallLog).values({
      id: randomUUID(),
      ...common,
      taskId: input.taskId!
    })
    return
  }
  await db.insert(checkerCallLog).values({
    id: randomUUID(),
    ...common,
    approvalId: input.approvalId!
  })
}
