/** 实时事件 SSE 订阅端点：每个连接独立订阅，支持零个或多个客户端同时消费。 */
import { randomUUID } from 'node:crypto'
import { createEventStream, getQuery } from 'h3'
import type { EventStreamMessage } from 'h3'
import type { RealtimeReadyEvent } from '#shared/types/realtime'
import { subscribeRealtimeEvents } from '../utils/realtime.ts'

const HEARTBEAT_INTERVAL_MS = 15_000

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const rawNovelId = query.novelId
  const novelId = typeof rawNovelId === 'string' && rawNovelId.trim() ? rawNovelId.trim() : null

  const eventStream = createEventStream(event)
  let closed = false
  let unsubscribe: (() => void) | null = null
  let heartbeat: ReturnType<typeof setInterval> | null = null
  let writeChain = Promise.resolve()

  /** 串行写入 SSE，避免并发推送交错。 */
  const enqueue = (message: EventStreamMessage) => {
    writeChain = writeChain.then(async () => {
      if (closed) return
      await eventStream.push(message)
    }).catch(() => {})
  }

  const cleanup = () => {
    if (closed) return
    closed = true
    if (heartbeat) {
      clearInterval(heartbeat)
      heartbeat = null
    }
    unsubscribe?.()
    unsubscribe = null
  }
  eventStream.onClosed(cleanup)

  try {
    unsubscribe = await subscribeRealtimeEvents((realtimeEvent) => {
      if (closed) return
      if (
        novelId
        && (realtimeEvent.type === 'queues.changed' || realtimeEvent.type === 'toolsets.changed')
        && realtimeEvent.novelId !== novelId
      ) {
        return
      }
      enqueue({ id: realtimeEvent.id, data: JSON.stringify(realtimeEvent) })
    })
  } catch (error) {
    console.error('[realtime] 建立 SSE 订阅失败', error)
  }

  if (closed) {
    unsubscribe?.()
    return
  }

  heartbeat = setInterval(() => {
    enqueue({ event: 'heartbeat', data: String(Date.now()) })
  }, HEARTBEAT_INTERVAL_MS)
  heartbeat.unref?.()

  const ready: RealtimeReadyEvent = {
    id: `ready-${randomUUID()}`,
    type: 'realtime.ready',
    occurredAt: new Date().toISOString()
  }
  enqueue({ id: ready.id, retry: 3000, data: JSON.stringify(ready) })

  return eventStream.send()
})
