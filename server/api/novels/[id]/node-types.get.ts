import { getStudioState } from '../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  return getStudioState().nodeTypes
    .filter(type => type.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
})
