/** 读取全部作品的有界任务与审批队列。 */
export default defineEventHandler(async (event) => {
  const { limit } = await getValidatedQuery(event, data => queueQuerySchema.parse(data ?? {}))
  const [goals, tasks, checkerApprovals, userApprovals] = await Promise.all([
    listQueueGoals(undefined, limit),
    listQueueTasks(undefined, limit),
    listQueueApprovals(undefined, 'checker', limit),
    listQueueApprovals(undefined, 'user', limit)
  ])
  return {
    goals,
    tasks,
    checkerApprovals,
    userApprovals
  } satisfies QueueOverviewDto
})
