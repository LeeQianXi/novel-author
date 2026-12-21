/** 重试受阻或已取消的任务。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const taskId = readRouteParam(event, 'taskId', '任务')
  await retryTask(novelId, taskId)
  wakeModelPool()
  return { ok: true } satisfies OkDto
})
