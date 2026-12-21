/** 按模型池条目的角色与副本数维护槽位，领取对应队列的待派发对象并按其类型使用对应身份处理。 */
import { Client } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { generateText, hasToolCall, stepCountIs } from 'ai'
import { db } from '../database/client'
import * as schema from '../database/schema'
import { approval, chapter, goal, modelPool, novel, task } from '../database/schema'
import {
  abortAllModelPoolRuns,
  registerActiveModelPoolRun,
  setModelPoolWakeHandler,
  type ModelPoolAbortReason
} from './modelPoolCoordinator'
import { publishRealtimeEvent } from './realtime.ts'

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
  /** 绑定章节 ID。 */
  chapterId: number | null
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
  goalId: number | null
  /** 绑定章节 ID。 */
  chapterId: number | null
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
  goalId: number | null
  /** 绑定章节 ID。 */
  chapterId: number | null
  /** 来源任务 ID。 */
  taskId: string
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 证据。 */
  evidence: string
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
const DEFAULT_RUN_TIMEOUT_MS = 10 * 60 * 1000

/** 解析单次模型执行超时毫秒数。
 */
function resolveRunTimeoutMs() {
  const raw = process.env.MODEL_POOL_RUN_TIMEOUT_MS
  if (!raw) {
    return DEFAULT_RUN_TIMEOUT_MS
  }
  const value = Number(raw)
  if (!Number.isFinite(value) || value < 1000) {
    console.warn('[model-pool] MODEL_POOL_RUN_TIMEOUT_MS 无效，使用默认超时')
    return DEFAULT_RUN_TIMEOUT_MS
  }
  return Math.trunc(value)
}

/** 将中止原因或异常转换为可读的失败说明。
 * @param error - 原始异常
 * @param reason - 中止原因
 * @param timeoutMs - 超时毫秒数
 */
function failureMessage(error: unknown, reason: ModelPoolAbortReason | null, timeoutMs: number) {
  if (reason === 'timeout') {
    return `模型执行超时（超过 ${Math.max(1, Math.round(timeoutMs / 1000))} 秒），已中止，可人工重试`
  }
  if (reason === 'disconnect') {
    return '数据库连接中断，执行已中止，可人工重试'
  }
  if (reason === 'shutdown') {
    return '服务停止，执行已中止，可人工重试'
  }
  if (reason === 'cancel') {
    return '执行已人工取消'
  }
  const message = error instanceof Error ? error.message : ''
  return (message || 'Agent 执行失败').slice(0, 10000)
}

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
      chapterId: goal.chapterId,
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
      chapterId: task.chapterId,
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
    goalId: task.goalId,
    chapterId: task.chapterId
  })
    .from(approval)
    .innerJoin(task, and(eq(task.id, approval.taskId), eq(task.novelId, approval.novelId)))
    .innerJoin(novel, eq(novel.id, approval.novelId))
    .where(and(
      eq(approval.status, 'queued'),
      eq(approval.kind, 'chapter_submit'),
      eq(task.status, 'done')
    ))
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
      evidence: approval.evidence
    })
  if (!updated) return null
  return {
    kind: 'approval',
    id: updated.id,
    novelId: candidate.novelExternalId,
    goalId: candidate.goalId,
    chapterId: candidate.chapterId,
    taskId: updated.taskId,
    title: updated.title,
    description: updated.description,
    evidence: updated.evidence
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
    await publishRealtimeEvent({
      type: 'queues.changed',
      novelId: item.novelId,
      entity: item.kind,
      entityId: item.id,
      action: 'claimed'
    })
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
  return lines.filter(Boolean).join('\n\n')
}

/** 读取处理对象绑定章节的标识与版本，供动作上下文注入。
 * @param item - 处理对象
 */
async function loadBoundChapterContext(item: ClaimedItem) {
  if (item.chapterId === null) {
    return {
      currentChapterId: null,
      currentChapterRevision: null
    }
  }
  const [row] = await db.select({
    currentChapterId: sql<string | null>`${chapter.id}::text`,
    currentChapterRevision: sql<string | null>`${chapter.updatedAt}::text`
  }).from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .where(and(eq(novel.externalId, item.novelId), eq(chapter.id, item.chapterId)))
    .limit(1)
  return {
    currentChapterId: row?.currentChapterId ?? null,
    currentChapterRevision: row?.currentChapterRevision ?? null
  }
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
  const finishTool = completionTool(item.kind)
  const startedAt = Date.now()
  let inputTokens = 0
  let outputTokens = 0
  try {
    if (signal.aborted) {
      throw new Error('执行已中止')
    }
    const chapterContext = await loadBoundChapterContext(item)
    // 每次领取都创建独立动作范围，只注入本对象所属作品、队列与章节上下文。
    const scope = await actionService.forContext(
      item.kind === 'goal'
        ? { novelId: item.novelId, identity, goalId: item.id, taskId: null, approvalId: null, ...chapterContext }
        : item.kind === 'task'
          ? { novelId: item.novelId, identity, goalId: item.goalId, taskId: item.id, approvalId: null, ...chapterContext }
          : { novelId: item.novelId, identity, goalId: item.goalId, taskId: item.taskId, approvalId: item.id, ...chapterContext }
    )
    // 模型、消息与工具集均为本次领取新建，避免跨对象复用上下文。
    const model = await resolveLanguageModel(modelGlobalId(entry.providerId, entry.modelId))
    const result = await generateText({
      model,
      instructions: getIdentityPrompt(identity),
      messages: [{ role: 'user', content: buildAssignment(item) }],
      tools: buildActionTools(scope),
      stopWhen: [hasToolCall(finishTool), stepCountIs(30)],
      abortSignal: signal
    })
    inputTokens = result.usage?.inputTokens ?? 0
    outputTokens = result.usage?.outputTokens ?? 0
    await assertCompleted(item)
  } catch (error) {
    await logCall(entry, item, {
      inputTokens,
      outputTokens,
      latencyMs: Date.now() - startedAt,
      success: false
    })
    throw error
  }
  await logCall(entry, item, {
    inputTokens,
    outputTokens,
    latencyMs: Date.now() - startedAt,
    success: true
  })
}

/** 将失去执行锁的运行中对象转为待人工处理。 */
async function recoverOrphanItems() {
  // 锁已释放但仍在运行的对象可能产生过副作用，转待人工检查后再重试。
  const running = await db.select({
    kind: sql<ClaimedItem['kind']>`'goal'::text`,
    id: sql<string>`${goal.id}::text`,
    novelId: novel.externalId
  })
    .from(goal)
    .innerJoin(novel, eq(novel.id, goal.novelId))
    .where(eq(goal.status, 'running'))
    .unionAll(
      db.select({
        kind: sql<ClaimedItem['kind']>`'task'::text`,
        id: task.id,
        novelId: novel.externalId
      })
        .from(task)
        .innerJoin(novel, eq(novel.id, task.novelId))
        .where(eq(task.status, 'running'))
    )
    .unionAll(
      db.select({
        kind: sql<ClaimedItem['kind']>`'approval'::text`,
        id: approval.id,
        novelId: novel.externalId
      })
        .from(approval)
        .innerJoin(novel, eq(novel.id, approval.novelId))
        .where(eq(approval.status, 'running'))
    )
  if (!running.length) return
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  const connectionDb = drizzle(connection, { schema })
  try {
    for (const item of running) {
      const lockKey = objectLockKey(item.kind, item.id)
      let locked = false
      try {
        const lock = await connectionDb.execute<{ locked: boolean }>(
          sql`select pg_try_advisory_lock(hashtextextended(${lockKey}, 0)) as locked`
        )
        locked = Boolean(lock.rows[0]?.locked)
        if (!locked) continue
        let changed = false
        if (item.kind === 'goal') {
          const updated = await connectionDb.update(goal)
            .set({
              status: 'blocked',
              summary: '运行中断，请检查已产生的变更后重试',
              updatedAt: sql`now()`
            })
            .where(and(eq(goal.id, Number(item.id)), eq(goal.status, 'running')))
            .returning({ id: goal.id })
          changed = updated.length > 0
        } else if (item.kind === 'task') {
          const updatedTask = await connectionDb.update(task)
            .set({
              status: 'blocked',
              summary: '运行中断，请检查已产生的变更后重试',
              updatedAt: sql`now()`
            })
            .where(and(eq(task.id, item.id), eq(task.status, 'running')))
            .returning({ id: task.id })
          const updatedApprovals = await connectionDb.update(approval)
            .set({
              status: 'blocked',
              review: '来源任务运行中断，请先重试任务',
              updatedAt: sql`now()`
            })
            .where(and(eq(approval.taskId, item.id), inArray(approval.status, ['queued', 'running'])))
            .returning({ id: approval.id })
          changed = updatedTask.length > 0 || updatedApprovals.length > 0
        } else {
          const updatedApprovals = await connectionDb.update(approval)
            .set({
              status: 'blocked',
              review: '运行中断，请检查已产生的变更后重试',
              updatedAt: sql`now()`
            })
            .where(and(eq(approval.id, item.id), eq(approval.status, 'running')))
            .returning({ id: approval.id })
          changed = updatedApprovals.length > 0
        }
        if (changed) {
          await publishRealtimeEvent({
            type: 'queues.changed',
            novelId: item.novelId,
            entity: item.kind,
            entityId: item.id,
            action: 'recovered'
          })
        }
      } catch (error) {
        console.error('[model-pool] 恢复中断对象失败', { kind: item.kind, id: item.id }, error)
      } finally {
        if (locked) {
          await connectionDb.execute(
            sql`select pg_advisory_unlock(hashtextextended(${lockKey}, 0))`
          ).catch(error => console.error('[model-pool] 释放恢复锁失败', error))
        }
      }
    }
  } finally {
    await connection.end()
  }
}

/** 统计各角色当前可派发的队列数量。 */
async function loadRoleDemands() {
  const rows = await db.select({
    role: sql<AgentIdentity>`'planner'::text`,
    count: sql<number>`count(*)::int`
  })
    .from(goal)
    .where(eq(goal.status, 'queued'))
    .unionAll(
      db.select({
        role: sql<AgentIdentity>`'worker'::text`,
        count: sql<number>`count(*)::int`
      })
        .from(task)
        .where(eq(task.status, 'queued'))
    )
    .unionAll(
      db.select({
        role: sql<AgentIdentity>`'checker'::text`,
        count: sql<number>`count(*)::int`
      })
        .from(approval)
        .innerJoin(task, and(eq(task.id, approval.taskId), eq(task.novelId, approval.novelId)))
        .where(and(
          eq(approval.status, 'queued'),
          eq(approval.kind, 'chapter_submit'),
          eq(task.status, 'done')
        ))
    )
  const demands = new Map<AgentIdentity, number>()
  for (const row of rows) {
    if (row.count > 0) {
      demands.set(row.role, row.count)
    }
  }
  return demands
}

/** 将执行失败的对象转为待人工处理，并保留可读原因。
 * @param item - 处理对象
 * @param message - 失败说明
 */
async function markItemBlocked(item: ClaimedItem, message: string) {
  if (item.kind === 'goal') {
    await db.update(goal)
      .set({ status: 'blocked', summary: message, updatedAt: sql`now()` })
      .where(and(eq(goal.id, item.id), eq(goal.status, 'running')))
  } else if (item.kind === 'task') {
    await db.update(task)
      .set({ status: 'blocked', summary: message, updatedAt: sql`now()` })
      .where(and(eq(task.id, item.id), eq(task.status, 'running')))
    await db.update(approval)
      .set({
        status: 'blocked',
        review: '来源任务执行未完成，请先重试任务',
        updatedAt: sql`now()`
      })
      .where(and(eq(approval.taskId, item.id), inArray(approval.status, ['queued', 'running'])))
  } else {
    await db.update(approval)
      .set({ status: 'blocked', review: message, updatedAt: sql`now()` })
      .where(and(eq(approval.id, item.id), eq(approval.status, 'running')))
  }
  await publishRealtimeEvent({
    type: 'queues.changed',
    novelId: item.novelId,
    entity: item.kind,
    entityId: item.id,
    action: 'blocked'
  })
}

/** 启动模型池轮询，返回服务关闭时的清理函数。 */
export function startModelPool() {
  // 活跃槽位只保存本次运行的执行过程，结束后移除；对象级中止由协调器管理。
  const active = new Map<string, Promise<void>>()
  const runTimeoutMs = resolveRunTimeoutMs()
  let stopped = false
  let pendingPoll = false
  let pollTask: Promise<void> | null = null
  let lastRecovery = 0

  /** 执行单个槽位的领取与处理。 */
  async function executeSlot(entry: ResolvedPoolEntry, slot: number) {
    const claim = await claimItem(entry, slot)
    if (!claim) {
      return
    }
    const controller = new AbortController()
    let abortReason: ModelPoolAbortReason | null = null
    const abortWith = (reason: ModelPoolAbortReason) => {
      if (abortReason) {
        return
      }
      abortReason = reason
      controller.abort(reason)
    }
    const disposeActive = registerActiveModelPoolRun(claim.item.kind, claim.item.id, abortWith)
    const timeout = setTimeout(() => abortWith('timeout'), runTimeoutMs)
    timeout.unref()
    const onDisconnect = () => abortWith('disconnect')
    claim.connection.on('error', onDisconnect)
    if (stopped) {
      abortWith('shutdown')
    }
    try {
      await runItem(claim.entry, claim.item, controller.signal)
    } catch (error) {
      const message = failureMessage(error, abortReason, runTimeoutMs)
      try {
        await markItemBlocked(claim.item, message)
      } catch (updateError) {
        console.error('[model-pool] 写入失败状态失败', updateError)
      }
    } finally {
      clearTimeout(timeout)
      claim.connection.off('error', onDisconnect)
      disposeActive()
      // 关闭连接释放跨进程锁，槽位可领取下一项。
      await claim.connection.end().catch(() => {})
    }
  }

  /** 启动一个槽位的执行，结束后移除活跃标记并立即检查下一项。 */
  function startSlot(entry: ResolvedPoolEntry, slot: number) {
    const key = `${entry.id}:${slot}`
    const promise = executeSlot(entry, slot)
      .catch(error => console.error('[model-pool]', error))
      .finally(() => {
        active.delete(key)
        schedulePoll()
      })
    active.set(key, promise)
  }

  /** 按角色待派发数量与空闲槽位启动执行。 */
  async function pollCycle() {
    if (stopped) {
      return
    }
    if (Date.now() - lastRecovery > 30000) {
      await recoverOrphanItems()
      lastRecovery = Date.now()
    }
    const demands = await loadRoleDemands()
    if (!demands.size) {
      return
    }
    const pendingRoles = [...demands.keys()]
    const entries = await db.select({
      id: modelPool.id,
      role: modelPool.role,
      providerModel: modelPool.providerModel,
      scale: modelPool.scale
    })
      .from(modelPool)
      .where(inArray(modelPool.role, pendingRoles))
      .orderBy(asc(modelPool.createdAt), asc(modelPool.id))
    const entriesByRole = new Map<AgentIdentity, ResolvedPoolEntry[]>()
    for (const entry of entries) {
      try {
        const resolved: ResolvedPoolEntry = {
          id: entry.id,
          role: entry.role as AgentIdentity,
          providerModel: entry.providerModel,
          scale: entry.scale,
          ...resolveModelRef(entry.providerModel)
        }
        const roleEntries = entriesByRole.get(resolved.role) ?? []
        roleEntries.push(resolved)
        entriesByRole.set(resolved.role, roleEntries)
      } catch (error) {
        console.error('[model-pool]', error)
      }
    }
    for (const [role, roleEntries] of entriesByRole) {
      let remaining = demands.get(role) ?? 0
      if (remaining <= 0 || !roleEntries.length) {
        continue
      }
      const maxScale = Math.max(...roleEntries.map(entry => entry.scale))
      // 按槽位轮转各模型条目，让同池模型共同分担队列，避免单个高副本条目独占。
      for (let slot = 0; slot < maxScale && remaining > 0; slot++) {
        for (const entry of roleEntries) {
          if (remaining <= 0) {
            break
          }
          if (slot >= entry.scale) {
            continue
          }
          const key = `${entry.id}:${slot}`
          if (stopped || active.has(key)) {
            continue
          }
          remaining -= 1
          startSlot(entry, slot)
        }
      }
    }
  }

  /** 触发一次调度；已有调度进行中时合并为下一轮。 */
  function schedulePoll() {
    if (stopped) {
      return
    }
    if (pollTask) {
      pendingPoll = true
      return
    }
    pendingPoll = false
    pollTask = pollCycle()
      .catch(error => console.error('[model-pool]', error))
      .finally(() => {
        pollTask = null
        if (pendingPoll && !stopped) {
          pendingPoll = false
          schedulePoll()
        }
      })
  }

  const unregisterWake = setModelPoolWakeHandler(schedulePoll)
  const timer = setInterval(() => schedulePoll(), POLL_INTERVAL)
  timer.unref()
  schedulePoll()
  return async () => {
    stopped = true
    pendingPoll = false
    unregisterWake()
    clearInterval(timer)
    abortAllModelPoolRuns('shutdown')
    await Promise.allSettled([...(pollTask ? [pollTask] : []), ...active.values()])
  }
}
