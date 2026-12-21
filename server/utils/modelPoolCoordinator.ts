/** 协调模型池执行器的唤醒信号与活跃任务中止。 */

/** 模型池任务中止原因。 */
export type ModelPoolAbortReason = 'shutdown' | 'cancel' | 'timeout' | 'disconnect'

/** 模型池处理对象类型。 */
export type ModelPoolItemKind = 'goal' | 'task' | 'approval'

/** 活跃任务控制句柄。 */
interface ActiveRun {
  abort: (reason: ModelPoolAbortReason) => void
}

const activeRuns = new Map<string, ActiveRun>()
let wakeHandler: (() => void) | null = null

/** 生成活跃任务的键。
 * @param kind - 对象类型
 * @param id - 对象 ID
 */
function activeRunKey(kind: ModelPoolItemKind, id: string | number) {
  return `${kind}:${id}`
}

/** 注册执行器唤醒处理函数，返回取消注册函数。
 * @param handler - 唤醒处理函数
 */
export function setModelPoolWakeHandler(handler: () => void) {
  wakeHandler = handler
  return () => {
    if (wakeHandler === handler) wakeHandler = null
  }
}

/** 通知执行器立即检查队列；执行器未启动时忽略。 */
export function wakeModelPool() {
  wakeHandler?.()
}

/** 注册活跃任务，返回注销函数。
 * @param kind - 对象类型
 * @param id - 对象 ID
 * @param abort - 中止回调
 */
export function registerActiveModelPoolRun(
  kind: ModelPoolItemKind,
  id: string | number,
  abort: (reason: ModelPoolAbortReason) => void
) {
  const key = activeRunKey(kind, id)
  const handle = { abort }
  activeRuns.set(key, handle)
  return () => {
    if (activeRuns.get(key) === handle) activeRuns.delete(key)
  }
}

/** 中止指定活跃任务。
 * @param kind - 对象类型
 * @param id - 对象 ID
 * @param reason - 中止原因
 */
export function abortModelPoolRun(
  kind: ModelPoolItemKind,
  id: string | number,
  reason: ModelPoolAbortReason
) {
  const handle = activeRuns.get(activeRunKey(kind, id))
  if (!handle) {
    return false
  }
  handle.abort(reason)
  return true
}

/** 中止全部活跃任务。
 * @param reason - 中止原因
 */
export function abortAllModelPoolRuns(reason: ModelPoolAbortReason) {
  for (const handle of [...activeRuns.values()]) {
    handle.abort(reason)
  }
}
