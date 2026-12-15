import { getStudioState } from '../mock/state'

export default defineEventHandler(() => {
  const state = getStudioState()
  return {
    novels: state.projects,
    pendingApprovals: state.approvals.filter(approval => approval.status === 'pending'),
    activeTasks: state.tasks.filter(task => task.status === 'running' || task.status === 'blocked'),
    runningTaskCount: state.tasks.filter(task => task.status === 'running').length,
    queuedTaskCount: state.tasks.filter(task => task.status === 'queued').length,
    nodeCount: state.nodes.length,
    nodeNovelCount: new Set(state.nodes.map(node => node.projectId)).size
  }
})
