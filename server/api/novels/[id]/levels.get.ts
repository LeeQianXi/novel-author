/** 读取小说的设定层级。 */
import { listLevels } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return listLevels(projectId)
})
