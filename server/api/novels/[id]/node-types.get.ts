/** 读取小说的节点类型。 */
import { listNodeTypes } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return listNodeTypes(projectId)
})
