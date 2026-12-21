/** 实时事件协议：服务端领域状态变化后广播失效通知，订阅者据此重新读取权威数据。 */

/** 队列变更涉及的实体类型。 */
export type RealtimeQueueEntity = 'goal' | 'task' | 'approval'

/** 队列变更动作。 */
export type RealtimeQueueAction
  = | 'created'
    | 'updated'
    | 'deleted'
    | 'claimed'
    | 'completed'
    | 'blocked'
    | 'recovered'
    | 'retried'
    | 'cancelled'
    | 'pending_review'
    | 'changes_requested'
    | 'decided'

/** 供应方与模型目录变更动作。 */
export type RealtimeProviderAction
  = | 'created'
    | 'updated'
    | 'deleted'
    | 'connection_changed'
    | 'synced'

/** 领域事件载荷。 */
export type RealtimeEventPayload
  = | {
    /** 作品队列数据发生变化。 */
    type: 'queues.changed'
    /** 作品外部 ID。 */
    novelId: string
    /** 变化实体类型。 */
    entity: RealtimeQueueEntity
    /** 变化实体 ID。 */
    entityId: string | number
    /** 变化动作。 */
    action: RealtimeQueueAction
  }
  | {
    /** 模型池配置发生变化。 */
    type: 'model-pool.changed'
    /** 模型池条目 ID。 */
    entryId: string
    /** 变化动作。 */
    action: 'created' | 'updated' | 'deleted'
  }
  | {
    /** 供应方、模型目录或其连接状态发生变化。 */
    type: 'providers.changed'
    /** 供应方 ID。 */
    providerId: string
    /** 变化动作。 */
    action: RealtimeProviderAction
  }
  | {
    /** 工作台设置发生变化。 */
    type: 'settings.changed'
    /** 变化动作。 */
    action: 'updated'
  }
  | {
    /** 作品级工具集开关发生变化。 */
    type: 'toolsets.changed'
    /** 作品外部 ID。 */
    novelId: string
    /** 变化动作。 */
    action: 'updated'
  }

/** 带唯一 ID 与发生时间的实时事件。 */
export type RealtimeEvent = RealtimeEventPayload & {
  /** 事件唯一 ID，与 SSE 的 id 字段一致。 */
  id: string
  /** ISO 8601 发生时间。 */
  occurredAt: string
}

/** 连接建立或重连后的就绪事件；客户端收到后应重新拉取当前数据。 */
export interface RealtimeReadyEvent {
  /** 事件唯一 ID。 */
  id: string
  /** 事件类型。 */
  type: 'realtime.ready'
  /** ISO 8601 发生时间。 */
  occurredAt: string
}

/** SSE 默认消息事件。 */
export type RealtimeStreamEvent = RealtimeReadyEvent | RealtimeEvent
