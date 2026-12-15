import { getStudioState } from '../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  return getStudioState().nodes.filter(node => node.projectId === projectId)
})
