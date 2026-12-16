import { getStudioState, updateLevel } from '../../mock/state'
import { levelUpdateSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const levelId = await readIdParam(event, '层级')

  const state = getStudioState()
  const level = state.levels.find(item => item.id === levelId)
  if (!level) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }

  const body = await readValidatedBody(event, data => levelUpdateSchema.parse(data ?? {}))
  const patch: Parameters<typeof updateLevel>[1] = {}

  if (body.name !== undefined) {
    patch.name = body.name
  }

  if (body.level !== undefined) {
    if (state.levels.some(item => item.projectId === level.projectId && item.id !== levelId && item.level === body.level)) {
      throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
    }
    patch.level = body.level
  }

  if (body.description !== undefined) {
    patch.description = body.description?.trim() || null
  }

  return updateLevel(levelId, patch)
})
