import { getStudioState } from '../mock/state'
import { getNodeStats, listProjects } from '../utils/worksRepository'

export default defineEventHandler(async () => {
  const state = getStudioState()
  const [novels, nodeStats] = await Promise.all([listProjects(), getNodeStats()])
  return {
    novels,
    pendingApprovals: state.approvals.filter(approval => approval.status === 'pending'),
    activeTasks: state.tasks.filter(task => task.status === 'running' || task.status === 'blocked'),
    runningTaskCount: state.tasks.filter(task => task.status === 'running').length,
    queuedTaskCount: state.tasks.filter(task => task.status === 'queued').length,
    nodeCount: nodeStats.nodeCount,
    nodeNovelCount: nodeStats.nodeNovelCount
  }
})
