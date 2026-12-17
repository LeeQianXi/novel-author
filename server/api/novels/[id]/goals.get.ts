/** 读取小说的工单。 */
import { getGoalsData } from '../../../utils/repository/goalRepository.ts'
import { projectExists } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '未找到小说' })
  }
  return getGoalsData(projectId)
})
