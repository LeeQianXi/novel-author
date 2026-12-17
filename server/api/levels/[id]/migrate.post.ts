/** 提交设定层级的migrate。 */
import { levelMigrateSchema, readIdParam } from '../../../utils/validation'
import { migrateLevelNodes } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const levelId = await readIdParam(event, '层级')
  const body = await readValidatedBody(event, data => levelMigrateSchema.parse(data))

  if (levelId === body.targetLevelId) {
    throw createError({ statusCode: 400, statusMessage: '目标层级不能与当前层级相同' })
  }

  const migrated = await migrateLevelNodes(levelId, body.targetLevelId)
  return { migrated }
})
