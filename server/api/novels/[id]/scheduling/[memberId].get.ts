/** 读取小说的调度。 */
import { getSchedulingMemberDetail } from '../../../../utils/repository/schedulingRepository.ts'
import { projectExists } from '../../../../utils/repository/worksRepository.ts'
import { readIdParam, readRouteParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const memberId = readRouteParam(event, 'memberId', '成员')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  const member = await getSchedulingMemberDetail(projectId, memberId)
  if (!member) {
    throw createError({ statusCode: 404, statusMessage: '调度成员不存在' })
  }
  return member
})
