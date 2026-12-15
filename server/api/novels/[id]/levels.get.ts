import { getStudioState } from '../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  return getStudioState().levels
    .filter(level => level.projectId === projectId)
    .sort((a, b) => a.level - b.level)
})
