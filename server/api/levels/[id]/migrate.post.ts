import { getStudioState, migrateLevelNodes } from '../../../mock/state'
import { levelMigrateSchema, readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const levelId = await readIdParam(event, '层级')
  const body = await readValidatedBody(event, data => levelMigrateSchema.parse(data))

  if (levelId === body.targetLevelId) {
    throw createError({ statusCode: 400, statusMessage: '目标层级不能与当前层级相同' })
  }

  const state = getStudioState()
  const source = state.levels.find(level => level.id === levelId)
  const target = state.levels.find(level => level.id === body.targetLevelId)
  if (!source || !target || source.projectId !== target.projectId) {
    throw createError({ statusCode: 400, statusMessage: '层级不存在或不属于同一部小说' })
  }

  const migrated = migrateLevelNodes(levelId, body.targetLevelId)
  return { migrated: migrated ?? 0 }
})
