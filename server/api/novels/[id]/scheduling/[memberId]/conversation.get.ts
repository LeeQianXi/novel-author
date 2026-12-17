/** 读取小说的调度的对话。 */
import type { SchedulingConversation } from '../../../../../../app/types/scheduling'
import { getConversationForMember } from '../../../../../utils/agentConversation'
import { readIdParam, readRouteParam } from '../../../../../utils/validation'
import { projectExists } from '../../../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event): Promise<SchedulingConversation> => {
  const projectId = await readIdParam(event, '小说')
  const memberId = readRouteParam(event, 'memberId', '成员')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '未找到小说' })
  }
  const conversation = await getConversationForMember(projectId, memberId)
  if (!conversation) {
    throw createError({ statusCode: 404, statusMessage: '未找到调度成员' })
  }
  return conversation
})
