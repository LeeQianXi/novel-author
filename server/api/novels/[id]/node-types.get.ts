import { listNodeTypes } from '../../../utils/worksRepository'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return listNodeTypes(projectId)
})
