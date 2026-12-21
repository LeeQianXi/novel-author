/** 按模型池条目的角色与副本数维护槽位，领取对应队列的待派发对象并按其类型使用对应身份处理。 */
import { Client } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { generateText, hasToolCall, stepCountIs } from 'ai'
import { db } from '../database/client'
import * as schema from '../database/schema'
import { approval, goal, modelPool, novel, task } from '../database/schema'

/** 数据库事务类型。 */
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** 模型池中的一条配置。 */
interface PoolEntry {
  /** 条目 ID。 */
  id: string
  /** Agent 角色（池）。 */
  role: AgentIdentity
  /** 模型全局 ID。 */
  providerModel: string
  /** 副本数。 */
  scale: number
}

/** 解析出供应方与模型 ID 的模型池配置。 */
interface ResolvedPoolEntry extends PoolEntry {
  /** 供应方 ID。 */
  providerId: string
  /** 模型 ID。 */
  modelId: string
}

/** 规划者领取的目标。 */
interface ClaimedGoal {
  kind: 'goal'
  /** 目标 ID。 */
  id: number
  /** 小说 ID。 */
  novelId: string
  /** 标题。 */
  title: string
  /** 目标描述。 */
  description: string
}

/** 执行者领取的任务。 */
interface ClaimedTask {
  kind: 'task'
  /** 任务 ID。 */
  id: string
  /** 小说 ID。 */
  novelId: string
  /** 工单 ID。 */
  goalId: number
  /** 标题。 */
  title: string
  /** 任务交接说明。 */
  brief: string
}

/** 检查者领取的审批。 */
interface ClaimedApproval {
  kind: 'approval'
  /** 审批 ID。 */
  id: string
  /** 小说 ID。 */
  novelId: string
  /** 工单 ID。 */
  goalId: number
  /** 来源任务 ID。 */
  taskId: string
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 证据。 */
  evidence: string
  /** 变更内容。 */
  diff: NodeField[]
}

/** 从三类队列领取到的处理对象。 */
type ClaimedItem = ClaimedGoal | ClaimedTask | ClaimedApproval

/** 已领取对象及其连接。 */
interface Claimed {
  connection: Client
  entry: ResolvedPoolEntry
  item: ClaimedItem
}

const POLL_INTERVAL = 2000

/** 生成池对象锁的键。
 * @param kind - 对象类型
 * @param id - 对象 ID
 */
function objectLockKey(kind: ClaimedItem['kind'], id: string | number) {
  return `novel-model-pool-${kind}:${id}`
}

/** 获取处理对象对应身份。
 * @param item - 处理对象
 */
function identityOf(item: ClaimedItem): AgentIdentity {
  if (item.kind === 'goal') return 'planner'
  if (item.kind === 'task') return 'worker'
  return 'checker'
}

/** 获取任务完成动作名。
 * @param kind - 对象类型
 */
function completionTool(kind: ClaimedItem['kind']) {
  if (kind === 'goal') return 'complete_goal'
  if (kind === 'task') return 'complete_task'
  return 'complete_approval'
}

/** 领取目标。
 * @param tx - 数据库事务
 */
async function claimGoal(tx: DbTransaction): Promise<ClaimedGoal | null> {
  const [candidate] = await tx.select({ id: goal.id })
    .from(goal)
    .where(eq(goal.status, 'queued'))
    .orderBy(asc(goal.createdAt), asc(goal.id))
    .limit(1)
    .for('update', { skipLocked: true })
  if (!candidate) return null
  await tx.execute(sql`select pg_advisory_lock(hashtextextended(${objectLockKey('goal', candidate.id)}, 0))`)
  const [row] = await tx.update(goal)
    .set({ status: 'running', updatedAt: sql`now()` })
    .from(novel)
    .where(and(eq(goal.id, candidate.id), eq(novel.id, goal.novelId)))
    .returning({
      id: goal.id,
      novelId: novel.externalId,
      title: goal.title,
      description: goal.description
    })
  return row ? { kind: 'goal', ...row } : null
}

/** 领取任务。
 * @param tx - 数据库事务
 */
async function claimTask(tx: DbTransaction): Promise<ClaimedTask | null> {
  const [candidate] = await tx.select({ id: task.id })
    .from(task)
    .where(eq(task.status, 'queued'))
    .orderBy(asc(task.createdAt), asc(task.id))
    .limit(1)
    .for('update', { skipLocked: true })
  if (!candidate) return null
  await tx.execute(sql`select pg_advisory_lock(hashtextextended(${objectLockKey('task', candidate.id)}, 0))`)
  const [row] = await tx.update(task)
    .set({ status: 'running', updatedAt: sql`now()` })
    .from(novel)
    .where(and(eq(task.id, candidate.id), eq(novel.id, task.novelId)))
    .returning({
      id: task.id,
      novelId: novel.externalId,
      goalId: task.goalId,
      title: task.title,
      brief: task.brief
    })
  return row ? { kind: 'task', ...row } : null
}

/** 领取审批；来源任务完成后再进入检查。
 * @param tx - 数据库事务
 */
async function claimApproval(tx: DbTransaction): Promise<ClaimedApproval | null> {
  const [candidate] = await tx.select({
    id: approval.id,
    novelExternalId: novel.externalId,
    goalId: task.goalId
  })
    .from(approval)
    .innerJoin(task, and(eq(task.id, approval.taskId), eq(task.novelId, approval.novelId)))
    .innerJoin(novel, eq(novel.id, approval.novelId))
    .where(and(eq(approval.status, 'queued'), eq(task.status, 'done')))
    .orderBy(asc(approval.createdAt), asc(approval.id))
    .limit(1)
    .for('update', { of: approval, skipLocked: true })
  if (!candidate) return null
  await tx.execute(sql`select pg_advisory_lock(hashtextextended(${objectLockKey('approval', candidate.id)}, 0))`)
  const [updated] = await tx.update(approval)
    .set({ status: 'running', updatedAt: sql`now()` })
    .where(eq(approval.id, candidate.id))
    .returning({
      id: approval.id,
      taskId: approval.taskId,
      title: approval.title,
      description: approval.description,
      evidence: approval.evidence,
      diff: approval.diff
    })
  if (!updated) return null
  return {
    kind: 'approval',
    id: updated.id,
    novelId: candidate.novelExternalId,
    goalId: candidate.goalId,
    taskId: updated.taskId,
    title: updated.title,
    description: updated.description,
    evidence: updated.evidence,
    diff: updated.diff
  }
}

/** 按模型池角色领取对应队列中的一项。
 * @param entry - 模型池条目
 * @param slot - 并行槽位
 */
async function claimItem(entry: ResolvedPoolEntry, slot: number): Promise<Claimed | null> {
  // 槽位锁占用期间保留独立连接；连接关闭时 PostgreSQL 自动释放槽位和对象锁。
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  let claimed = false
  try {
    const connectionDb = drizzle(connection, { schema })
    const lock = await connectionDb.execute<{ locked: boolean }>(
      sql`select pg_try_advisory_lock(hashtextextended(${`novel-model-pool-slot:${entry.id}:${slot}`}, 0)) as locked`
    )
    if (!lock.rows[0]?.locked) return null
    const item = await connectionDb.transaction(async (tx) => {
      if (entry.role === 'planner') return claimGoal(tx)
      if (entry.role === 'worker') return claimTask(tx)
      return claimApproval(tx)
    })
    if (!item) return null
    claimed = true
    return { connection, entry, item }
  } finally {
    if (!claimed) await connection.end().catch(() => {})
  }
}

/** 记录一次模型调用日志，日志写入失败不影响处理结果。
 * @param entry - 模型池条目
 * @param item - 处理对象
 * @param stats - 用量与耗时
 */
async function logCall(
  entry: ResolvedPoolEntry,
  item: ClaimedItem,
  stats: { inputTokens: number, outputTokens: number, latencyMs: number, success: boolean }
) {
  const base = {
    novelId: item.novelId,
    identity: identityOf(item),
    model: modelGlobalId(entry.providerId, entry.modelId),
    providerId: entry.providerId,
    modelId: entry.modelId,
    inputTokens: stats.inputTokens,
    outputTokens: stats.outputTokens,
    latencyMs: stats.latencyMs,
    success: stats.success
  }
  const log = item.kind === 'goal'
    ? recordCall({ ...base, goalId: item.id })
    : item.kind === 'task'
      ? recordCall({ ...base, taskId: item.id })
      : recordCall({ ...base, approvalId: item.id })
  await log.catch(error => console.error('[model-pool]', error))
}

/** 构造分派内容。
 * @param item - 处理对象
 */
function buildAssignment(item: ClaimedItem) {
  if (item.kind === 'goal') {
    return `${item.title}\n\n${item.description}`
  }
  if (item.kind === 'task') {
    return item.brief ? `${item.title}\n\n${item.brief}` : item.title
  }
  const lines = [item.title, item.description]
  if (item.evidence) lines.push(`证据：${item.evidence}`)
  if (item.diff.length) {
    lines.push(`变更内容：\n${item.diff.map(field => `${field.label}: ${field.value}`).join('\n')}`)
  }
  return lines.filter(Boolean).join('\n\n')
}

/** 校验处理对象已完成结束动作。
 * @param item - 处理对象
 */
async function assertCompleted(item: ClaimedItem) {
  if (item.kind === 'goal') {
    const current = await getGoal(item.novelId, item.id)
    if (current?.status !== 'done') throw new Error('Agent 未完成目标，需人工检查后重试')
    return
  }
  if (item.kind === 'task') {
    const current = await findNovelTask(item.novelId, item.id)
    if (current?.status !== 'done') throw new Error('Agent 未完成任务，需人工检查后重试')
    return
  }
  const [current] = await db.select({ status: approval.status })
    .from(approval)
    .innerJoin(novel, eq(novel.id, approval.novelId))
    .where(and(eq(novel.externalId, item.novelId), eq(approval.id, item.id)))
    .limit(1)
  const status = current?.status
  if (status !== 'pending' && status !== 'changes_requested') {
    throw new Error('Agent 未完成审批检查，需人工检查后重试')
  }
}

/** 执行池对象。
 * @param entry - 模型池条目
 * @param item - 处理对象
 * @param signal - 取消信号
 */
async function runItem(entry: ResolvedPoolEntry, item: ClaimedItem, signal: AbortSignal) {
  const identity = identityOf(item)
  // 每次领取都创建独立动作范围，只注入本对象所属小说、队列上下文与身份。
  const scope = getActionService().forContext(
    item.kind === 'goal'
      ? { novelId: item.novelId, identity, goalId: item.id, taskId: null, approvalId: null }
      : item.kind === 'task'
        ? { novelId: item.novelId, identity, goalId: item.goalId, taskId: item.id, approvalId: null }
        : { novelId: item.novelId, identity, goalId: item.goalId, taskId: item.taskId, approvalId: item.id }
  )
  const finishTool = completionTool(item.kind)
  const model = await resolveLanguageModel(modelGlobalId(entry.providerId, entry.modelId))
  const startedAt = Date.now()
  let result
  try {
    result = await generateText({
      model,
      instructions: `${getIdentityPrompt(identity)}\n\n处理当前池中的对象，完成后调用 ${finishTool} 结束。`,
      messages: [{ role: 'user', content: buildAssignment(item) }],
      tools: buildActionTools(scope),
      stopWhen: [hasToolCall(finishTool), stepCountIs(30)],
      abortSignal: signal
    })
  } catch (error) {
    await logCall(entry, item, { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - startedAt, success: false })
    throw error
  }
  await logCall(entry, item, {
    inputTokens: result.usage?.inputTokens ?? 0,
    outputTokens: result.usage?.outputTokens ?? 0,
    latencyMs: Date.now() - startedAt,
    success: true
  })
  await assertCompleted(item)
}

/** 将失去执行锁的运行中对象转为待人工处理。 */
async function recoverOrphanItems() {
  // 锁已释放但仍在运行的对象可能产生过副作用，转待人工检查后再重试。
  const running = await db.select({
    kind: sql<ClaimedItem['kind']>`'goal'::text`,
    id: sql<string>`${goal.id}::text`
  })
    .from(goal)
    .where(eq(goal.status, 'running'))
    .unionAll(
      db.select({
        kind: sql<ClaimedItem['kind']>`'task'::text`,
        id: task.id
      })
        .from(task)
        .where(eq(task.status, 'running'))
    )
    .unionAll(
      db.select({
        kind: sql<ClaimedItem['kind']>`'approval'::text`,
        id: approval.id
      })
        .from(approval)
        .where(eq(approval.status, 'running'))
    )
  if (!running.length) return
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  const connectionDb = drizzle(connection, { schema })
  try {
    for (const item of running) {
      const lockKey = objectLockKey(item.kind, item.id)
      const lock = await connectionDb.execute<{ locked: boolean }>(
        sql`select pg_try_advisory_lock(hashtextextended(${lockKey}, 0)) as locked`
      )
      if (!lock.rows[0]?.locked) continue
      try {
        if (item.kind === 'goal') {
          await connectionDb.update(goal)
            .set({
              status: 'blocked',
              summary: '运行中断，请检查已产生的变更后重试',
              updatedAt: sql`now()`
            })
            .where(and(eq(goal.id, Number(item.id)), eq(goal.status, 'running')))
        } else if (item.kind === 'task') {
          await connectionDb.update(task)
            .set({
              status: 'blocked',
              summary: '运行中断，请检查已产生的变更后重试',
              updatedAt: sql`now()`
            })
            .where(and(eq(task.id, item.id), eq(task.status, 'running')))
          await connectionDb.update(approval)
            .set({ status: 'blocked', updatedAt: sql`now()` })
            .where(and(eq(approval.taskId, item.id), inArray(approval.status, ['queued', 'running'])))
        } else {
          await connectionDb.update(approval)
            .set({
              status: 'blocked',
              review: '运行中断，请检查已产生的变更后重试',
              updatedAt: sql`now()`
            })
            .where(and(eq(approval.id, item.id), eq(approval.status, 'running')))
        }
      } finally {
        await connectionDb.execute(
          sql`select pg_advisory_unlock(hashtextextended(${lockKey}, 0))`
        )
      }
    }
  } finally {
    await connection.end()
  }
}

/** 启动模型池轮询，返回服务关闭时的清理函数。 */
export function startModelPool() {
  // 活跃槽位只保存本次运行的取消信号和执行过程，结束后移除。
  const active = new Map<string, { controller: AbortController, promise: Promise<void> }>()
  let stopped = false
  let polling = false
  let lastRecovery = 0

  /** poll。 */
  async function poll() {
    if (stopped || polling) return
    polling = true
    try {
      if (Date.now() - lastRecovery > 30000) {
        await recoverOrphanItems()
        lastRecovery = Date.now()
      }
      const queued = await db.select({ role: sql<AgentIdentity>`'planner'::text` })
        .from(goal)
        .where(eq(goal.status, 'queued'))
        .union(
          db.select({ role: sql<AgentIdentity>`'worker'::text` })
            .from(task)
            .where(eq(task.status, 'queued'))
        )
        .union(
          db.select({ role: sql<AgentIdentity>`'checker'::text` })
            .from(approval)
            .innerJoin(task, and(eq(task.id, approval.taskId), eq(task.novelId, approval.novelId)))
            .where(and(eq(approval.status, 'queued'), eq(task.status, 'done')))
        )
      const pendingRoles = queued.map(row => row.role)
      if (!pendingRoles.length) return
      const entries = await db.select({
        id: modelPool.id,
        role: modelPool.role,
        providerModel: modelPool.providerModel,
        scale: modelPool.scale
      })
        .from(modelPool)
        .where(inArray(modelPool.role, pendingRoles))
      const resolvedEntries: ResolvedPoolEntry[] = []
      for (const entry of entries) {
        try {
          resolvedEntries.push({
            id: entry.id,
            role: entry.role as AgentIdentity,
            providerModel: entry.providerModel,
            scale: entry.scale,
            ...resolveModelRef(entry.providerModel)
          })
        } catch (error) {
          console.error('[model-pool]', error)
        }
      }
      for (const entry of resolvedEntries) {
        for (let slot = 0; slot < entry.scale; slot++) {
          const key = `${entry.id}:${slot}`
          if (stopped || active.has(key)) continue
          const controller = new AbortController()
          const promise = (async () => {
            const claim = await claimItem(entry, slot)
            if (!claim) return
            /** 处理on Disconnect。 */
            const onDisconnect = () => controller.abort()
            claim.connection.on('error', onDisconnect)
            try {
              await runItem(claim.entry, claim.item, controller.signal)
            } catch (error) {
              const message = (error instanceof Error ? error.message : 'Agent 执行失败').slice(0, 10000)
              if (claim.item.kind === 'goal') {
                await db.update(goal)
                  .set({ status: 'blocked', summary: message, updatedAt: sql`now()` })
                  .where(and(eq(goal.id, claim.item.id), eq(goal.status, 'running')))
              } else if (claim.item.kind === 'task') {
                await db.update(task)
                  .set({ status: 'blocked', summary: message, updatedAt: sql`now()` })
                  .where(and(eq(task.id, claim.item.id), eq(task.status, 'running')))
                await db.update(approval)
                  .set({ status: 'blocked', updatedAt: sql`now()` })
                  .where(and(eq(approval.taskId, claim.item.id), inArray(approval.status, ['queued', 'running'])))
              } else {
                await db.update(approval)
                  .set({ status: 'blocked', review: message, updatedAt: sql`now()` })
                  .where(and(eq(approval.id, claim.item.id), eq(approval.status, 'running')))
              }
            } finally {
              // 关闭连接释放跨进程锁，槽位可领取下一项。
              await claim.connection.end().catch(() => {})
            }
          })().catch(error => console.error('[model-pool]', error))
            .finally(() => active.delete(key))
          active.set(key, { controller, promise })
        }
      }
    } catch (error) {
      console.error('[model-pool]', error)
    } finally {
      polling = false
    }
  }

  const timer = setInterval(() => void poll(), POLL_INTERVAL)
  timer.unref()
  void poll()
  return async () => {
    stopped = true
    clearInterval(timer)
    for (const worker of active.values()) worker.controller.abort()
    await Promise.allSettled([...active.values()].map(worker => worker.promise))
  }
}
