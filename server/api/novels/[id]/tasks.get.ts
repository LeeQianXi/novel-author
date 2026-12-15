import { getStudioState } from '../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  return getStudioState().tasks.filter(task => task.projectId === projectId)
})
