/** 提交设定层级的migrate。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const levelId = readRouteParam(event, 'levelId', '层级')
  const body = await readValidatedBody(event, data => levelMigrateSchema.parse(data))

  if (levelId === body.targetLevelId) {
    throw createError({ statusCode: 400, message: '目标层级不能与当前层级相同' })
  }

  const levels = await listLevels(novelId)
  if (!levels.some(level => level.id === levelId)) {
    throw createError({ statusCode: 404, message: '层级不存在' })
  }
  if (!levels.some(level => level.id === body.targetLevelId)) {
    throw createError({ statusCode: 400, message: '目标层级不存在或不属于同一部小说' })
  }

  const migrated = await migrateLevelNodes(levelId, body.targetLevelId)
  return { migrated }
})
