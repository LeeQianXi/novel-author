/** 读取小说的调度。 */
import { getSchedulingGraph } from '../../../utils/repository/schedulingRepository.ts'
import { projectExists } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return getSchedulingGraph(projectId)
})
