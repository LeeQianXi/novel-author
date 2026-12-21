/** 取消目标，并停止其未完成的任务与检查审批。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const value = Number(readRouteParam(event, 'goalId', '目标'))
  if (!Number.isInteger(value) || value <= 0) {
    throw createError({ statusCode: 400, message: '目标 id 无效' })
  }
  const cancelled = await cancelGoal(novelId, value)
  abortModelPoolRun('goal', value, 'cancel')
  for (const taskId of cancelled.taskIds) {
    abortModelPoolRun('task', taskId, 'cancel')
  }
  for (const approvalId of cancelled.approvalIds) {
    abortModelPoolRun('approval', approvalId, 'cancel')
  }
  return { ok: true } satisfies OkDto
})
