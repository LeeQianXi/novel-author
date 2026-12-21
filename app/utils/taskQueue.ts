/** 定义队列阶段的展示元数据与前端截断规则。 */
import { DEFAULT_QUEUE_LIMIT } from '#shared/constants'
import type { QueuePhase } from '#shared/utils/queue'
import { phaseCountsFromStatusCounts } from '#shared/utils/queue'
import type { QueueBucketVo } from '~/types/vo'

/** 阶段展示顺序：正在处理 > 排队中 > 已经完成。 */
export const QUEUE_PHASE_ORDER = ['processing', 'queued', 'completed'] as const satisfies readonly QueuePhase[]

/** 阶段展示元数据。 */
export const QUEUE_PHASE_META: Record<QueuePhase, { label: string, color: SemanticColor }> = {
  processing: { label: '正在处理', color: 'info' },
  queued: { label: '排队中', color: 'neutral' },
  completed: { label: '已经完成', color: 'success' }
}

/** 有界队列的前端展示结果。 */
export interface QueueListResult<T> {
  /** 当前展示的条目；折叠时只保留高优先级条目。 */
  visible: T[]
  /** 全部条目数（来自服务端聚合）。 */
  total: number
  /** 当前已加载的有界条目数。 */
  loadedCount: number
  /** 各阶段条目数（来自服务端聚合）。 */
  counts: Record<QueuePhase, number>
}

/** 对服务端已按优先级有序返回的有界队列做折叠展示。
 * @param bucket - 服务端队列桶
 * @param phaseOf - 状态到阶段的映射
 * @param options - 截断与展开配置
 */
export function buildQueueList<T, S extends string>(
  bucket: QueueBucketVo<T, S>,
  phaseOf: (status: S) => QueuePhase,
  options: { limit?: number, expanded?: boolean } = {}
): QueueListResult<T> {
  const limit = Math.max(0, options.limit ?? DEFAULT_QUEUE_LIMIT)
  return {
    visible: options.expanded ? bucket.items : bucket.items.slice(0, limit),
    total: bucket.total,
    loadedCount: bucket.items.length,
    counts: phaseCountsFromStatusCounts(bucket.statusCounts, phaseOf)
  }
}
