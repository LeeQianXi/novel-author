/** 提交小说的调度的人工干预。 */
import { applySchedulingIntervention } from '../../../../../utils/repository/schedulingRepository.ts'
import { projectExists } from '../../../../../utils/repository/worksRepository.ts'
import {
  readIdParam,
  readRouteParam,
  schedulingInterventionSchema
} from '../../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const memberId = readRouteParam(event, 'memberId', '成员')
  const body = await readValidatedBody(
    event,
    data => schedulingInterventionSchema.parse(data ?? {})
  )
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  const member = await applySchedulingIntervention(
    projectId,
    memberId,
    body.action,
    body.note
  )
  if (!member) {
    throw createError({ statusCode: 404, statusMessage: '调度成员不存在' })
  }
  return member
})
