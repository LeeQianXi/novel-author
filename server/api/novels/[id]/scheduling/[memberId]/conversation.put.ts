/** 保存小说的调度的对话。 */
import type { UIMessage } from 'ai'
import { safeValidateUIMessages } from 'ai'
import { z } from 'zod'
import { saveConversationMessages } from '../../../../../utils/repository/conversationRepository.ts'
import { getSchedulingMemberDetail } from '../../../../../utils/repository/schedulingRepository.ts'
import { findProjectTask } from '../../../../../utils/repository/taskRepository.ts'
import { readIdParam, readRouteParam } from '../../../../../utils/validation'
import { projectExists } from '../../../../../utils/repository/worksRepository.ts'

const conversationSchema = z.object({
  taskId: z.string().trim().min(1, '缺少任务 id'),
  messages: z.array(z.unknown())
})

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const memberId = readRouteParam(event, 'memberId', '成员')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '未找到小说' })
  }
  const member = await getSchedulingMemberDetail(projectId, memberId)
  if (!member) {
    throw createError({ statusCode: 404, statusMessage: '未找到调度成员' })
  }
  const body = await readValidatedBody(event, data => conversationSchema.parse(data))
  const task = await findProjectTask(projectId, body.taskId)
  if (!task || task.role !== member.role) {
    throw createError({ statusCode: 404, statusMessage: '未找到任务' })
  }
  const validated = await safeValidateUIMessages<UIMessage>({
    messages: body.messages
  })
  if (!validated.success) {
    throw createError({ statusCode: 400, statusMessage: '消息格式无效' })
  }
  const saved = await saveConversationMessages(task.id, validated.data)
  if (!saved) {
    throw createError({ statusCode: 404, statusMessage: '未找到任务' })
  }
  return { taskId: task.id }
})
