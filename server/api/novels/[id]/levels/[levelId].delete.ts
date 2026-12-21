/** 删除设定层级。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const levelId = readRouteParam(event, 'levelId', '层级')
  const existing = await getLevel(levelId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '层级不存在' })
  }

  const result = await deleteLevel(levelId)
  if (!result) {
    throw createError({ statusCode: 404, message: '层级不存在' })
  }
  return { ok: true, removedNodes: result.removedNodes }
})
