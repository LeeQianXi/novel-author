import { getStudioState, updateLevel } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const levelId = getRouterParam(event, 'id')

  if (!levelId) {
    throw createError({ statusCode: 400, statusMessage: '缺少层级 id' })
  }

  const state = getStudioState()
  const level = state.levels.find(item => item.id === levelId)
  if (!level) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }

  const body = await readBody<{
    name?: string
    level?: unknown
    description?: string | null
  }>(event)
  const patch: Parameters<typeof updateLevel>[1] = {}

  if (body?.name !== undefined) {
    if (!body.name.trim()) {
      throw createError({ statusCode: 400, statusMessage: '层级名称不能为空' })
    }
    patch.name = body.name.trim()
  }

  if (body?.level !== undefined) {
    if (typeof body.level !== 'number' || !Number.isInteger(body.level) || body.level < 0) {
      throw createError({ statusCode: 400, statusMessage: '层级必须是非负整数' })
    }
    if (state.levels.some(item => item.projectId === level.projectId && item.id !== levelId && item.level === body.level)) {
      throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
    }
    patch.level = body.level
  }

  if (body?.description !== undefined) {
    patch.description = body.description?.trim() || null
  }

  return updateLevel(levelId, patch)
})
