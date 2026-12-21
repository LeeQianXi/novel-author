/** 更新设定层级。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const levelId = readRouteParam(event, 'levelId', '层级')
  const existing = await getLevel(levelId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '层级不存在' })
  }

  const body = await readValidatedBody(event, data => levelUpdateSchema.parse(data ?? {}))
  const patch: { name?: string, description?: string | null, level?: number } = {}

  if (body.name !== undefined) {
    patch.name = body.name
  }

  if (body.level !== undefined) {
    patch.level = body.level
  }

  if (body.description !== undefined) {
    patch.description = body.description?.trim() || null
  }

  const level = await updateLevel(levelId, patch)
  if (!level) {
    throw createError({ statusCode: 404, message: '层级不存在' })
  }
  return level
})
