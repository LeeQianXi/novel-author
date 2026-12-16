import { addLevel, getStudioState } from '../../mock/state'
import { levelCreateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => levelCreateSchema.parse(data))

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
