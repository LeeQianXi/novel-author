/** 取消任务，并停止其进行中的检查审批。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const taskId = readRouteParam(event, 'taskId', '任务')
  const cancelled = await cancelTask(novelId, taskId)
  abortModelPoolRun('task', taskId, 'cancel')
  for (const approvalId of cancelled.approvalIds) {
    abortModelPoolRun('approval', approvalId, 'cancel')
  }
  return { ok: true } satisfies OkDto
})
