import { getStudioState } from '../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  return getStudioState().chapters.filter(chapter => chapter.projectId === projectId)
})
