/** 读取工作台。 */
import { getNodeStats, listProjects } from '../utils/repository/worksRepository.ts'

export default defineEventHandler(async () => {
  const [novels, nodeStats] = await Promise.all([listProjects(), getNodeStats()])
  return {
    novels,
    pendingApprovals: [],
    activeTasks: [],
    runningTaskCount: 0,
    queuedTaskCount: 0,
    nodeCount: nodeStats.nodeCount,
    nodeNovelCount: nodeStats.nodeNovelCount
  }
})
