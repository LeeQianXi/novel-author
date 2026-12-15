import { getStudioState } from '../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  const project = getStudioState().projects.find(item => item.id === projectId)

  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  return project
})
