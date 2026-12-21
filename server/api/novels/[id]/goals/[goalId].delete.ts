/** 删除小说的工单。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const value = Number(readRouteParam(event, 'goalId', '目标'))
  if (!Number.isInteger(value) || value <= 0) {
    throw createError({ statusCode: 400, statusMessage: '目标 id 无效' })
  }
  if (!(await deleteGoal(novelId, value))) {
    throw createError({ statusCode: 404, statusMessage: '未找到目标' })
  }
  return { ok: true }
})
