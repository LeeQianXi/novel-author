/** 读取小说的校验规则。 */
import { listValidationRules } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return listValidationRules(projectId)
})
