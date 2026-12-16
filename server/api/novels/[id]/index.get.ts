import { getStudioState } from '../../../mock/state'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const project = getStudioState().projects.find(item => item.id === projectId)

  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  return project
})
