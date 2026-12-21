/** 读取工作台。 */
export default defineEventHandler(async () => {
  const [novels, nodeStats] = await Promise.all([listNovels(), getNodeStats()])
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
