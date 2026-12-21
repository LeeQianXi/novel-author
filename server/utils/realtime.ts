/** 跨进程实时事件总线：通过 PostgreSQL LISTEN/NOTIFY 向当前进程的多个订阅者广播领域状态变化。 */
import { randomUUID } from 'node:crypto'
import { Client } from 'pg'
import type { Notification } from 'pg'
import type { RealtimeEvent, RealtimeEventPayload } from '#shared/types/realtime'
import { pool } from '../database/client.ts'

/** 事件订阅回调。 */
export type RealtimeEventListener = (event: RealtimeEvent) => void

const CHANNEL = 'novel_author_realtime'
const RECONNECT_DELAY_MS = 3000

const subscribers = new Set<RealtimeEventListener>()
let listenerClient: Client | null = null
let connecting: Promise<void> | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let bridgeGeneration = 0

/** 校验并解析监听连接收到的通知载荷。
 * @param payload - 通知载荷
 */
function parseRealtimeEvent(payload?: string): RealtimeEvent | null {
  if (!payload) {
    return null
  }
  try {
    const value = JSON.parse(payload) as Partial<RealtimeEvent> & { type?: unknown }
    if (typeof value.id !== 'string' || typeof value.occurredAt !== 'string') {
      return null
    }
    if (value.type === 'queues.changed' || value.type === 'toolsets.changed') {
      return typeof value.novelId === 'string' ? value as RealtimeEvent : null
    }
    if (value.type === 'model-pool.changed') {
      return typeof value.entryId === 'string' ? value as RealtimeEvent : null
    }
    if (value.type === 'providers.changed') {
      return typeof value.providerId === 'string' ? value as RealtimeEvent : null
    }
    if (value.type === 'settings.changed') {
      return value as RealtimeEvent
    }
    return null
  } catch {
    return null
  }
}

/** 向当前进程的全部订阅者分发事件。 */
function dispatchRealtimeEvent(event: RealtimeEvent) {
  for (const listener of [...subscribers]) {
    try {
      listener(event)
    } catch (error) {
      console.error('[realtime] 处理实时事件失败', error)
    }
  }
}

/** 安排监听连接重试。
 * @param generation - 连接代次
 */
function scheduleReconnect(generation: number) {
  if (generation !== bridgeGeneration || subscribers.size === 0 || reconnectTimer) {
    return
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    void ensureListener()
  }, RECONNECT_DELAY_MS)
  reconnectTimer.unref()
}

/** 建立监听连接并开始接收通知。
 * @param generation - 连接代次
 */
async function connectListener(generation: number) {
  const nextClient = new Client({ connectionString: process.env.DATABASE_URL })
  let disconnected = false
  const handleDisconnect = (error?: Error) => {
    if (disconnected || listenerClient !== nextClient) {
      return
    }
    disconnected = true
    listenerClient = null
    if (error) {
      console.error('[realtime] 事件监听连接异常，稍后重连', error)
    }
    void nextClient.end().catch(() => {})
    scheduleReconnect(generation)
  }
  nextClient.on('notification', (notification: Notification) => {
    if (generation !== bridgeGeneration || notification.channel !== CHANNEL) {
      return
    }
    const realtimeEvent = parseRealtimeEvent(notification.payload)
    if (realtimeEvent) {
      dispatchRealtimeEvent(realtimeEvent)
    }
  })
  nextClient.on('error', error => handleDisconnect(error))
  nextClient.on('end', () => handleDisconnect())
  try {
    await nextClient.connect()
    await nextClient.query(`LISTEN ${CHANNEL}`)
    if (generation !== bridgeGeneration || subscribers.size === 0) {
      disconnected = true
      await nextClient.end().catch(() => {})
      return
    }
    listenerClient = nextClient
  } catch (error) {
    disconnected = true
    await nextClient.end().catch(() => {})
    console.error('[realtime] 连接事件监听失败，稍后重试', error)
    scheduleReconnect(generation)
  }
}

/** 确保当前进程已建立唯一的监听连接。 */
async function ensureListener() {
  if (subscribers.size === 0 || listenerClient) {
    return
  }
  if (connecting) {
    return connecting
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  const generation = bridgeGeneration
  connecting = connectListener(generation).finally(() => {
    connecting = null
  })
  return connecting
}

/** 关闭监听连接并作废旧代次。 */
function resetListener() {
  bridgeGeneration += 1
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  connecting = null
  const current = listenerClient
  listenerClient = null
  if (current) {
    void current.end().catch(() => {})
  }
}

/** 发布领域事件。事件仅作尽力而为的失效通知，发布失败不影响业务写入。
 * @param input - 事件载荷
 */
export async function publishRealtimeEvent(input: RealtimeEventPayload): Promise<void> {
  const event: RealtimeEvent = {
    ...input,
    id: `evt-${randomUUID()}`,
    occurredAt: new Date().toISOString()
  }
  try {
    await pool.query('select pg_notify($1, $2)', [CHANNEL, JSON.stringify(event)])
  } catch (error) {
    console.error('[realtime] 发布实时事件失败', error)
  }
}

/** 订阅实时事件，返回取消订阅函数；最后一个订阅者离开时释放监听连接。
 * @param listener - 事件回调
 */
export async function subscribeRealtimeEvents(listener: RealtimeEventListener): Promise<() => void> {
  subscribers.add(listener)
  await ensureListener()
  let active = true
  return () => {
    if (!active) {
      return
    }
    active = false
    subscribers.delete(listener)
    if (subscribers.size === 0) {
      resetListener()
    }
  }
}

/** 关闭当前进程的全部实时事件订阅与监听连接。 */
export function closeRealtimeBridge() {
  subscribers.clear()
  resetListener()
}
