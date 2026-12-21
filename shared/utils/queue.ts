/** 队列阶段划分与状态归类的共享规则。 */
import type { ApprovalStatus, TaskStatus } from '../types/enums'

/** 队列展示阶段。 */
export type QueuePhase = 'processing' | 'queued' | 'completed'

/** 检查队列包含的审批状态。 */
export const CHECKER_APPROVAL_STATUSES = [
  'queued',
  'running',
  'blocked',
  'changes_requested'
] as const satisfies readonly ApprovalStatus[]

/** 用户审批队列包含的审批状态。 */
export const USER_APPROVAL_STATUSES = [
  'pending',
  'approved',
  'rejected'
] as const satisfies readonly ApprovalStatus[]

const TASK_STATUS_PHASE: Record<TaskStatus, QueuePhase> = {
  running: 'processing',
  queued: 'queued',
  blocked: 'queued',
  paused: 'queued',
  done: 'completed',
  failed: 'completed',
  cancelled: 'completed'
}

const CHECKER_APPROVAL_PHASE: Record<ApprovalStatus, QueuePhase> = {
  running: 'processing',
  queued: 'queued',
  blocked: 'queued',
  pending: 'queued',
  changes_requested: 'completed',
  approved: 'completed',
  rejected: 'completed'
}

const USER_APPROVAL_PHASE: Record<ApprovalStatus, QueuePhase> = {
  queued: 'completed',
  running: 'completed',
  blocked: 'completed',
  changes_requested: 'completed',
  pending: 'queued',
  approved: 'completed',
  rejected: 'completed'
}

/** 获取任务状态的队列阶段。
 * @param status - 任务状态
 */
export function taskQueuePhase(status: TaskStatus): QueuePhase {
  return TASK_STATUS_PHASE[status]
}

/** 获取检查审批状态的队列阶段。
 * @param status - 审批状态
 */
export function checkerApprovalPhase(status: ApprovalStatus): QueuePhase {
  return CHECKER_APPROVAL_PHASE[status]
}

/** 获取用户审批状态的队列阶段。
 * @param status - 审批状态
 */
export function userApprovalPhase(status: ApprovalStatus): QueuePhase {
  return USER_APPROVAL_PHASE[status]
}

/** 汇总按状态聚合的查询结果，得到状态计数与总数。
 * @param rows - 数据库按状态聚合的行
 */
export function summarizeStatusCounts<S extends string>(
  rows: readonly { status: string, count: number }[]
): { total: number, statusCounts: Partial<Record<S, number>> } {
  const statusCounts: Partial<Record<S, number>> = {}
  let total = 0
  for (const row of rows) {
    statusCounts[row.status as S] = row.count
    total += row.count
  }
  return { total, statusCounts }
}

/** 根据状态计数汇总各阶段数量，供有界队列接口使用。
 * @param statusCounts - 按状态聚合的数量
 * @param phaseOf - 状态到阶段的映射
 */
export function phaseCountsFromStatusCounts<S extends string>(
  statusCounts: Partial<Record<S, number>>,
  phaseOf: (status: S) => QueuePhase
): Record<QueuePhase, number> {
  const counts: Record<QueuePhase, number> = { processing: 0, queued: 0, completed: 0 }
  for (const [status, count] of Object.entries(statusCounts) as Array<[S, number]>) {
    if (count > 0) {
      counts[phaseOf(status)] += count
    }
  }
  return counts
}
