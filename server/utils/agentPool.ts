/** 按角色维护跨小说共享的 Agent 槽位并领取队列任务。 */
import { randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { generateText, hasToolCall, stepCountIs } from 'ai'
import type { UIMessage } from 'ai'
import { SCHEDULING_MEMBER_ROLES } from '../../app/types/scheduling'
import { pool } from '../database/client'
import { getActionService } from './actionRegistry'
import { buildActionTools } from './actionTools'
import { saveConversationMessages } from './repository/conversationRepository.ts'
import { resolveLanguageModel } from './languageModel'
import { getRolePrompt } from './rolePrompts'
import { findProjectTask } from './repository/taskRepository.ts'

/** 可以由 Agent 池处理任务的角色。 */
type AgentRole = typeof SCHEDULING_MEMBER_ROLES[number]

// 每个角色的槽位跨进程共享；槽位空闲后清除本次运行状态。
const SLOTS_PER_ROLE = 2
const POLL_INTERVAL = 2000

/** 已由 Agent 池领取的任务及其所属小说和模型。 */
interface ClaimedTask {
  /** ID。 */
  id: string
  /** 小说ID。 */
  novelId: string
  /** 工单ID。 */
  goalId: number
  /** 标题。 */
  title: string
  /** 角色。 */
  role: AgentRole
  /** 模型。 */
  model: string
  /** 任务交接说明。 */
  brief: string
}

/** 领取任务。
 * @param role - 角色
 * @param slot - 池槽位
 */
async function claimTask(role: AgentRole, slot: number) {
  // 会话锁占用期间保留独立连接；连接关闭时 PostgreSQL 自动释放槽位和任务锁。
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  let claimed = false
  try {
    const lock = await connection.query<{ locked: boolean }>(
      'select pg_try_advisory_lock(hashtextextended($1, 0)) as locked',
      [`novel-agent-slot:${role}:${slot}`]
    )
    if (!lock.rows[0]?.locked) return null
    await connection.query('begin')
    // 按角色从所有小说的队列中领取任务，跳过其他调度器已锁定的行。
    const candidate = await connection.query<{ id: string }>(
      `select id from task where role = $1 and status = 'queued'
       order by created_at, id for update skip locked limit 1`, [role]
    )
    if (!candidate.rows[0]) {
      await connection.query('rollback')
      return null
    }
    const id = candidate.rows[0].id
    await connection.query('select pg_advisory_lock(hashtextextended($1, 0))', [`novel-agent-task:${id}`])
    const result = await connection.query<ClaimedTask>(
      `update task t set status = 'running', updated_at = now()
       from novel n where t.id = $1 and n.id = t.novel_id
       returning t.id, n.external_id as "novelId", t.goal_id as "goalId",
         t.title, t.role, t.model, t.brief`, [id]
    )
    await connection.query('commit')
    claimed = true
    return { connection, task: result.rows[0]! }
  } finally {
    if (!claimed) await connection.end().catch(() => {})
  }
}

/** 执行任务。
 * @param task - 任务
 * @param signal - 取消信号
 */
async function runTask(task: ClaimedTask, signal: AbortSignal) {
  // 每次领取都创建独立动作范围，只注入本任务所属小说和工单的标识。
  const scope = getActionService().forContext({
    novelId: task.novelId, memberId: task.role, role: task.role,
    taskId: task.id, goalId: task.goalId
  })
  const assignment = task.brief ? `${task.title}\n\n${task.brief}` : task.title
  // 对话从当前任务开始，资料由 Agent 按需通过动作读取。
  const messages: UIMessage[] = [{
    id: randomUUID(), role: 'user', parts: [{ type: 'text', text: assignment }]
  }]
  await saveConversationMessages(task.id, messages)
  const model = await resolveLanguageModel(task.model)
  const result = await generateText({
    model,
    instructions: `${getRolePrompt(task.role)}\n\n开始或继续任务时检查任务通知，按需读取资料。完成后保存交接结果并结束任务。`,
    messages: [{ role: 'user', content: assignment }],
    tools: buildActionTools(scope),
    stopWhen: [hasToolCall('complete_task'), stepCountIs(30)],
    abortSignal: signal
  })
  const current = await findProjectTask(task.novelId, task.id)
  // 只有完成动作已写入任务状态，才将本次运行视为成功。
  if (current?.status === 'done') {
    messages.push({
      id: randomUUID(), role: 'assistant',
      parts: [{ type: 'text', text: result.text || current.summary }]
    })
    await saveConversationMessages(task.id, messages)
  } else {
    throw new Error('Agent 未完成任务，需人工检查后重试')
  }
}

/** 将失去执行锁的运行中任务转为待人工处理。 */
async function recoverOrphanTasks() {
  // 锁已释放但仍在运行的任务可能产生过副作用，转待人工检查后再重试。
  const running = await pool.query<{ id: string }>(`select id from task where status = 'running'`)
  if (!running.rows.length) return
  const connection = new Client({ connectionString: process.env.DATABASE_URL })
  await connection.connect()
  try {
    for (const task of running.rows) {
      const lock = await connection.query<{ locked: boolean }>(
        'select pg_try_advisory_lock(hashtextextended($1, 0)) as locked',
        [`novel-agent-task:${task.id}`]
      )
      if (!lock.rows[0]?.locked) continue
      try {
        await connection.query(
          `update task set status = 'blocked', summary = '运行中断，请检查已产生的变更后重试',
           updated_at = now() where id = $1 and status = 'running'`, [task.id]
        )
      } finally {
        await connection.query('select pg_advisory_unlock(hashtextextended($1, 0))', [`novel-agent-task:${task.id}`])
      }
    }
  } finally {
    await connection.end()
  }
}

/** 启动各角色队列轮询，返回服务关闭时的清理函数。 */
export function startAgentPools() {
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
        await recoverOrphanTasks()
        lastRecovery = Date.now()
      }
      const queued = await pool.query<{ role: AgentRole }>(
        `select distinct role from task where status = 'queued' and role = any($1::text[])`,
        [SCHEDULING_MEMBER_ROLES]
      )
      for (const { role } of queued.rows) {
        for (let slot = 0; slot < SLOTS_PER_ROLE; slot++) {
          const key = `${role}:${slot}`
          if (stopped || active.has(key)) continue
          const controller = new AbortController()
          const promise = (async () => {
            const claim = await claimTask(role, slot)
            if (!claim) return
            /** 处理on Disconnect。 */
            const onDisconnect = () => controller.abort()
            claim.connection.on('error', onDisconnect)
            try {
              await runTask(claim.task, controller.signal)
            } catch (error) {
              const message = error instanceof Error ? error.message : 'Agent 执行失败'
              await pool.query(
                `update task set status = 'blocked', summary = $2, updated_at = now()
                 where id = $1 and status = 'running'`,
                [claim.task.id, message.slice(0, 10000)]
              )
            } finally {
              // 关闭连接释放跨进程锁，槽位可领取下一项任务。
              await claim.connection.end().catch(() => {})
            }
          })().catch(error => console.error('[agent-pool]', error))
            .finally(() => active.delete(key))
          active.set(key, { controller, promise })
        }
      }
    } catch (error) {
      console.error('[agent-pool]', error)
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
