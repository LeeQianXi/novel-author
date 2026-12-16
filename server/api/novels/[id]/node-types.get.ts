import { getStudioState } from '../../../mock/state'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return getStudioState().nodeTypes
    .filter(type => type.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
})
