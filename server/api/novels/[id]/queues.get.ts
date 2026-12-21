/** 读取当前作品的有界任务与审批队列。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const { limit } = await getValidatedQuery(event, data => queueQuerySchema.parse(data ?? {}))
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  const [goals, tasks, checkerApprovals, userApprovals] = await Promise.all([
    listQueueGoals(novelId, limit),
    listQueueTasks(novelId, limit),
    listQueueApprovals(novelId, 'checker', limit),
    listQueueApprovals(novelId, 'user', limit)
  ])
  return {
    goals,
    tasks,
    checkerApprovals,
    userApprovals
  } satisfies QueueOverviewDto
})
