/** 按模型池条目的身份与并行数维护全局槽位并领取对应队列。 */
import { Client } from 'pg'
import { generateText, hasToolCall, stepCountIs } from 'ai'
import type { AgentIdentity } from '~/types/studio'
import { pool } from '../database/client'
import { getActionService } from './actionRegistry'
import { buildActionTools } from './actionTools'
import { resolveLanguageModel } from './languageModel'
import { getIdentityPrompt } from './identityPrompts'
import { modelGlobalId, resolveModelRef } from './modelCatalog'
import { recordCall } from './repository/callLogRepository.ts'
import { getGoal } from './repository/goalRepository.ts'
import { findProjectTask } from './repository/taskRepository.ts'

/** 模型池中的一条配置。 */
interface PoolEntry {
  /** 条目 ID。 */
  id: string
  /** Agent 角色。 */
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
  /** 模型。 */
  model: string
  /** 供应方 ID。 */
  providerId: string
  /** 模型 ID。 */
  modelId: string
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
  /** 模型。 */
  model: string
  /** 供应方 ID。 */
  providerId: string
  /** 模型 ID。 */
  modelId: string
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
  diff: { label: string, value: string }[]
  /** 模型。 */
  model: string
  /** 供应方 ID。 */
  providerId: string
  /** 模型 ID。 */
  modelId: string
}

/** 从三类队列领取到的处理对象。 */
type ClaimedItem = ClaimedGoal | ClaimedTask | ClaimedApproval

/** 已领取对象及其连接。 */
interface Claimed {
  connection: Client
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
 * @param connection - 数据库连接
 * @param entry - 模型池条目
 */
async function claimGoal(connection: Client, entry: ResolvedPoolEntry): Promise<ClaimedGoal | null> {
  const candidate = await connection.query<{ id: number }>(
    `select id from goal
     where status = 'queued' and provider_id is null
     order by created_at, id limit 1 for update skip locked`
  )
  const id = candidate.rows[0]?.id
  if (id === undefined) return null
  await connection.query(
    'select pg_advisory_lock(hashtextextended($1, 0))',
    [objectLockKey('goal', id)]
  )
  const result = await connection.query<Omit<ClaimedGoal, 'kind'>>(
    `update goal g
     set status = 'running', model = $2, provider_id = $3, model_id = $4, updated_at = now()
     from novel n
     where g.id = $1 and n.id = g.novel_id
     returning g.id, n.external_id as "novelId", g.title, g.description,
       g.model, g.provider_id as "providerId", g.model_id as "modelId"`,
    [id, modelGlobalId(entry.providerId, entry.modelId), entry.providerId, entry.modelId]
  )
  const row = result.rows[0]
  return row ? { kind: 'goal', ...row } : null
}

/** 领取任务。
 * @param connection - 数据库连接
 * @param entry - 模型池条目
 */
async function claimTask(connection: Client, entry: ResolvedPoolEntry): Promise<ClaimedTask | null> {
  const candidate = await connection.query<{ id: string }>(
    `select id from task
     where status = 'queued' and provider_id is null
     order by created_at, id limit 1 for update skip locked`
  )
  const id = candidate.rows[0]?.id
  if (id === undefined) return null
  await connection.query(
    'select pg_advisory_lock(hashtextextended($1, 0))',
    [objectLockKey('task', id)]
  )
  const result = await connection.query<Omit<ClaimedTask, 'kind'>>(
    `update task t
     set status = 'running', model = $2, provider_id = $3, model_id = $4, updated_at = now()
     from novel n
     where t.id = $1 and n.id = t.novel_id
     returning t.id, n.external_id as "novelId", t.goal_id as "goalId",
       t.title, t.brief, t.model, t.provider_id as "providerId", t.model_id as "modelId"`,
    [id, modelGlobalId(entry.providerId, entry.modelId), entry.providerId, entry.modelId]
  )
  const row = result.rows[0]
  return row ? { kind: 'task', ...row } : null
}

/** 领取审批；来源任务完成后再进入检查。
 * @param connection - 数据库连接
 * @param entry - 模型池条目
 */
async function claimApproval(connection: Client, entry: ResolvedPoolEntry): Promise<ClaimedApproval | null> {
  const candidate = await connection.query<{ id: string }>(
    `select a.id from approval a
     join task t on t.id = a.task_id and t.novel_id = a.novel_id
     where a.status = 'queued' and a.provider_id is null and t.status = 'done'
     order by a.created_at, a.id limit 1 for update of a skip locked`
  )
  const id = candidate.rows[0]?.id
  if (id === undefined) return null
  await connection.query(
    'select pg_advisory_lock(hashtextextended($1, 0))',
    [objectLockKey('approval', id)]
  )
  const result = await connection.query<Omit<ClaimedApproval, 'kind'>>(
    `update approval a
     set status = 'running', model = $2, provider_id = $3, model_id = $4, updated_at = now()
     from novel n, task t
     where a.id = $1 and n.id = a.novel_id and t.id = a.task_id
     returning a.id, n.external_id as "novelId", t.goal_id as "goalId", t.id as "taskId",
       a.title, a.description, a.evidence, a.diff, a.model,
       a.provider_id as "providerId", a.model_id as "modelId"`,
    [id, modelGlobalId(entry.providerId, entry.modelId), entry.providerId, entry.modelId]
  )
  const row = result.rows[0]
  return row ? { kind: 'approval', ...row } : null
}

/** 按身份领取对应队列中的一项。
 * @param entry - 模型池条目
 * @param slot - 并行槽位
 */
async function claimItem(entry: ResolvedPoolEntry, slot: number): Promise<Claimed | null> {
  // 槽位锁占用期间保留独立连接；连接关闭时 PostgreSQL 自动释放槽位和对象锁。
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  let claimed = false
  try {
    const lock = await connection.query<{ locked: boolean }>(
      'select pg_try_advisory_lock(hashtextextended($1, 0)) as locked',
      [`novel-model-pool-slot:${entry.id}:${slot}`]
    )
    if (!lock.rows[0]?.locked) return null
    await connection.query('begin')
    const item = entry.role === 'planner'
      ? await claimGoal(connection, entry)
      : entry.role === 'worker'
        ? await claimTask(connection, entry)
        : await claimApproval(connection, entry)
    if (!item) {
      await connection.query('rollback')
      return null
    }
    await connection.query('commit')
    claimed = true
    return { connection, item }
  } finally {
    if (!claimed) await connection.end().catch(() => {})
  }
}

/** 记录一次模型调用日志，日志写入失败不影响处理结果。
 * @param item - 处理对象
 * @param stats - 用量与耗时
 */
async function logCall(
  item: ClaimedItem,
  stats: { inputTokens: number, outputTokens: number, latencyMs: number, success: boolean }
) {
  const base = {
    projectId: item.novelId,
    identity: identityOf(item),
    model: item.model,
    providerId: item.providerId,
    modelId: item.modelId,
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
    const current = await findProjectTask(item.novelId, item.id)
    if (current?.status !== 'done') throw new Error('Agent 未完成任务，需人工检查后重试')
    return
  }
  const result = await pool.query<{ status: string }>(
    `select a.status from approval a join novel n on n.id = a.novel_id
     where n.external_id = $1 and a.id = $2 limit 1`,
    [item.novelId, item.id]
  )
  const status = result.rows[0]?.status
  if (status !== 'pending' && status !== 'changes_requested') {
    throw new Error('Agent 未完成审批检查，需人工检查后重试')
  }
}

/** 执行池对象。
 * @param item - 处理对象
 * @param signal - 取消信号
 */
async function runItem(item: ClaimedItem, signal: AbortSignal) {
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
  const model = await resolveLanguageModel(item.model)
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
    await logCall(item, { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - startedAt, success: false })
    throw error
  }
  await logCall(item, {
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
  const running = await pool.query<{ kind: ClaimedItem['kind'], id: string }>(
    `select 'goal'::text as kind, id::text as id from goal where status = 'running'
     union all
     select 'task'::text as kind, id from task where status = 'running'
     union all
     select 'approval'::text as kind, id from approval where status = 'running'`
  )
  if (!running.rows.length) return
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  try {
    for (const item of running.rows) {
      const lockKey = objectLockKey(item.kind, item.id)
      const lock = await connection.query<{ locked: boolean }>(
        'select pg_try_advisory_lock(hashtextextended($1, 0)) as locked',
        [lockKey]
      )
      if (!lock.rows[0]?.locked) continue
      try {
        if (item.kind === 'goal') {
          await connection.query(
            `update goal set status = 'blocked', summary = '运行中断，请检查已产生的变更后重试',
             updated_at = now() where id = $1::int and status = 'running'`, [item.id]
          )
        } else if (item.kind === 'task') {
          await connection.query(
            `update task set status = 'blocked', summary = '运行中断，请检查已产生的变更后重试',
             updated_at = now() where id = $1 and status = 'running'`, [item.id]
          )
          await connection.query(
            `update approval set status = 'blocked', updated_at = now()
             where task_id = $1 and status in ('queued', 'running')`, [item.id]
          )
        } else {
          await connection.query(
            `update approval set status = 'blocked', review = '运行中断，请检查已产生的变更后重试',
             updated_at = now() where id = $1 and status = 'running'`, [item.id]
          )
        }
      } finally {
        await connection.query('select pg_advisory_unlock(hashtextextended($1, 0))', [lockKey])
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
      const queued = await pool.query<{ identity: AgentIdentity }>(
        `select distinct identity from (
          select 'planner'::text as identity from goal
          where status = 'queued' and provider_id is null
          union all
          select 'worker'::text as identity from task
          where status = 'queued' and provider_id is null
          union all
          select 'checker'::text as identity
          from approval a join task t on t.id = a.task_id and t.novel_id = a.novel_id
          where a.status = 'queued' and a.provider_id is null and t.status = 'done'
        ) queued`
      )
      const queuedIdentities = queued.rows.map(row => row.identity)
      if (!queuedIdentities.length) return
      const entries = await pool.query<PoolEntry>(
        `select id, role, provider_model as "providerModel", scale
         from model_pool where role = any($1::text[])`,
        [queuedIdentities]
      )
      const resolvedEntries: ResolvedPoolEntry[] = []
      for (const entry of entries.rows) {
        try {
          resolvedEntries.push({ ...entry, ...resolveModelRef(entry.providerModel) })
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
              await runItem(claim.item, controller.signal)
            } catch (error) {
              const message = (error instanceof Error ? error.message : 'Agent 执行失败').slice(0, 10000)
              if (claim.item.kind === 'goal') {
                await pool.query(
                  `update goal set status = 'blocked', summary = $2, updated_at = now()
                   where id = $1 and status = 'running'`,
                  [claim.item.id, message]
                )
              } else if (claim.item.kind === 'task') {
                await pool.query(
                  `update task set status = 'blocked', summary = $2, updated_at = now()
                   where id = $1 and status = 'running'`,
                  [claim.item.id, message]
                )
                await pool.query(
                  `update approval set status = 'blocked', updated_at = now()
                   where task_id = $1 and status in ('queued', 'running')`,
                  [claim.item.id]
                )
              } else {
                await pool.query(
                  `update approval set status = 'blocked', review = $2, updated_at = now()
                   where id = $1 and status = 'running'`,
                  [claim.item.id, message]
                )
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
