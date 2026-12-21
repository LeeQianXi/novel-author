/** 通过 SSE 订阅服务端实时事件，失效相关查询缓存并补齐断线期间的变化。 */
import type { RealtimeStreamEvent } from '#shared/types/realtime'

const FLUSH_DELAY_MS = 40

/** 建连/重连后需要整体失效的查询键范围。 */
function isRealtimeQueryKey(key: readonly unknown[]) {
  const root = key[0]
  if (root === 'queues' || root === 'dashboard' || root === 'model-pool'
    || root === 'providers' || root === 'models' || root === 'settings' || root === 'chapter') {
    return true
  }
  if (root === 'novel') {
    const topic = key[2]
    return topic === 'queues' || topic === 'tasks' || topic === 'goals' || topic === 'approvals'
      || topic === 'chapters' || topic === 'chapter-stats' || topic === 'chapter-continue'
      || topic === 'chapter-options' || topic === 'toolsets'
  }
  return false
}

interface PendingInvalidations {
  full: boolean
  queuesAll: boolean
  queueNovelIds: Set<string>
  approvalDecisionNovelIds: Set<string>
  toolsetNovelIds: Set<string>
  dashboard: boolean
  modelPool: boolean
  providers: boolean
  models: boolean
  settings: boolean
}

function createPending(): PendingInvalidations {
  return {
    full: false,
    queuesAll: false,
    queueNovelIds: new Set(),
    approvalDecisionNovelIds: new Set(),
    toolsetNovelIds: new Set(),
    dashboard: false,
    modelPool: false,
    providers: false,
    models: false,
    settings: false
  }
}

/** 保持全局唯一的实时订阅，服务端事件驱动查询失效与重新拉取。 */
export function useRealtimeUpdates() {
  const queryCache = useQueryCache()
  let pending = createPending()
  let flushTimer: ReturnType<typeof setTimeout> | null = null

  /** 发起缓存失效，不阻塞用户交互。 */
  function invalidate(filters: Parameters<typeof queryCache.invalidateQueries>[0]) {
    void queryCache.invalidateQueries(filters).catch(() => {})
  }

  /** 合并短时间内的多个事件，统一刷新活跃查询。 */
  function flushPending() {
    const snapshot = pending
    pending = createPending()
    if (snapshot.full) {
      invalidate({ predicate: entry => isRealtimeQueryKey(entry.key) })
      return
    }
    if (snapshot.queuesAll) {
      invalidate({ key: queryKeys.queues() })
    }
    for (const novelId of snapshot.queueNovelIds) {
      invalidate({ key: queryKeys.queues(novelId) })
      invalidate({ key: queryKeys.tasks(novelId) })
      invalidate({ key: queryKeys.goals(novelId) })
      invalidate({ key: queryKeys.approvals(novelId) })
    }
    for (const novelId of snapshot.approvalDecisionNovelIds) {
      invalidate({ key: queryKeys.chapters(novelId) })
      invalidate({ key: queryKeys.chapterStats(novelId) })
      invalidate({ key: queryKeys.continueChapter(novelId) })
      invalidate({ key: queryKeys.chapterOptions(novelId) })
    }
    for (const novelId of snapshot.toolsetNovelIds) {
      invalidate({ key: queryKeys.toolsets(novelId) })
    }
    if (snapshot.dashboard) invalidate({ key: queryKeys.dashboard() })
    if (snapshot.modelPool) invalidate({ key: queryKeys.modelPool() })
    if (snapshot.providers) invalidate({ key: queryKeys.providers() })
    if (snapshot.models) invalidate({ key: queryKeys.models() })
    if (snapshot.settings) invalidate({ key: queryKeys.settings() })
  }

  function scheduleFlush() {
    if (flushTimer) return
    flushTimer = setTimeout(() => {
      flushTimer = null
      flushPending()
    }, FLUSH_DELAY_MS)
  }

  /** 解析消息并累积待失效的查询范围。 */
  function applyMessage(raw: string) {
    let message: RealtimeStreamEvent
    try {
      message = JSON.parse(raw) as RealtimeStreamEvent
    } catch {
      return
    }
    if (!message || typeof message !== 'object' || typeof message.type !== 'string') {
      return
    }
    switch (message.type) {
      case 'realtime.ready':
        pending.full = true
        break
      case 'queues.changed':
        if (typeof message.novelId !== 'string') return
        pending.queuesAll = true
        pending.queueNovelIds.add(message.novelId)
        pending.dashboard = true
        if (message.entity === 'approval' && message.action === 'decided') {
          pending.approvalDecisionNovelIds.add(message.novelId)
        }
        break
      case 'model-pool.changed':
        pending.modelPool = true
        break
      case 'toolsets.changed':
        if (typeof message.novelId !== 'string') return
        pending.toolsetNovelIds.add(message.novelId)
        break
      case 'providers.changed':
        pending.providers = true
        pending.models = true
        pending.modelPool = true
        pending.settings = true
        break
      case 'settings.changed':
        pending.settings = true
        break
      default:
        return
    }
    scheduleFlush()
  }

  const { data } = useEventSource('/api/events', ['message'], {
    autoReconnect: { retries: -1, delay: 3000 }
  })
  watch(data, (raw) => {
    if (typeof raw === 'string' && raw) {
      applyMessage(raw)
    }
  }, { flush: 'sync' })

  tryOnScopeDispose(() => {
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
  })
}
