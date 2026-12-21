/** 重试受阻或已取消的目标。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const value = Number(readRouteParam(event, 'goalId', '目标'))
  if (!Number.isInteger(value) || value <= 0) {
    throw createError({ statusCode: 400, message: '目标 id 无效' })
  }
  await retryGoal(novelId, value)
  wakeModelPool()
  return { ok: true } satisfies OkDto
})
