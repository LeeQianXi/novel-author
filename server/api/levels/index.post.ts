import { addLevel, getStudioState } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    projectId?: string
    name?: string
    level?: unknown
    description?: string | null
  }>(event)

  if (!body?.projectId || !body.name?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'projectId、name 不能为空' })
  }

  if (typeof body.level !== 'number' || !Number.isInteger(body.level) || body.level < 0) {
    throw createError({ statusCode: 400, statusMessage: '层级必须是非负整数' })
  }

  const state = getStudioState()
  if (!state.projects.some(project => project.id === body.projectId)) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  if (state.levels.some(level => level.projectId === body.projectId && level.level === body.level)) {
    throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
  }

  return addLevel({
    projectId: body.projectId,
    name: body.name,
    level: body.level,
    description: body.description ?? null
  })
})
