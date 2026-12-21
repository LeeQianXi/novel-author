/** 读取工作台。 */
import { taskQueuePhase } from '#shared/utils/queue'

const DASHBOARD_QUEUE_LIMIT = 12

export default defineEventHandler(async () => {
  const [novels, nodeStats, userApprovals, tasks] = await Promise.all([
    listNovels(),
    getNodeStats(),
    listQueueApprovals(undefined, 'user', DASHBOARD_QUEUE_LIMIT),
    listQueueTasks(undefined, DASHBOARD_QUEUE_LIMIT)
  ])
  return {
    novels,
    pendingApprovals: userApprovals.items.filter(item => item.status === 'pending'),
    pendingApprovalCount: userApprovals.statusCounts.pending ?? 0,
    activeTasks: tasks.items.filter(item => taskQueuePhase(item.status) !== 'completed'),
    runningTaskCount: tasks.statusCounts.running ?? 0,
    queuedTaskCount: tasks.statusCounts.queued ?? 0,
    nodeCount: nodeStats.nodeCount,
    nodeNovelCount: nodeStats.nodeNovelCount
  } satisfies DashboardDto
})
