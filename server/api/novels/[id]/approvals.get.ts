import { getStudioState } from '../../../mock/state'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return getStudioState().approvals.filter(approval => approval.projectId === projectId)
})
