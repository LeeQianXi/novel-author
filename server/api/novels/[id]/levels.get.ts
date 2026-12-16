import { getStudioState } from '../../../mock/state'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return getStudioState().levels
    .filter(level => level.projectId === projectId)
    .sort((a, b) => a.level - b.level)
})
