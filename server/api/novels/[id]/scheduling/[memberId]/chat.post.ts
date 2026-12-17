/** 提交小说的调度的chat。 */
import { safeValidateUIMessages, stepCountIs, streamText } from 'ai'
import type { UIMessage } from 'ai'
import { buildAgentContext } from '../../../../../utils/agentContext'
import { saveMemberInbox } from '../../../../../utils/repository/conversationRepository.ts'
import { recordCall } from '../../../../../utils/repository/callLogRepository.ts'
import { resolveLanguageModel } from '../../../../../utils/languageModel'
import { readIdParam, readRouteParam } from '../../../../../utils/validation'
import { projectExists } from '../../../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const memberId = readRouteParam(event, 'memberId', '成员')
  if (!(await projectExists(novelId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readBody<{ messages?: unknown }>(event)
  if (!Array.isArray(body?.messages)) {
    throw createError({ statusCode: 400, statusMessage: '缺少消息列表' })
  }
  const validated = await safeValidateUIMessages<UIMessage>({
    messages: body.messages
  })
  if (!validated.success) {
    throw createError({ statusCode: 400, statusMessage: '消息格式无效' })
  }

  const context = await buildAgentContext({
    novelId,
    memberId,
    uiMessages: validated.data
  })
  if (!context) {
    throw createError({ statusCode: 404, statusMessage: '调度成员不存在' })
  }
  if (!context.member.model) {
    throw createError({ statusCode: 400, statusMessage: '成员未配置可用的对话模型' })
  }
  if (!context.messages.length) {
    throw createError({ statusCode: 400, statusMessage: '没有可发送的消息' })
  }

  if (context.member.status === 'paused' || (context.member.status === 'waiting' && context.member.currentTask === null)) {
    throw createError({ statusCode: 409, statusMessage: '任务已暂停或等待处理' })
  }
  const taskId = context.taskId
  if (taskId) {
    throw createError({ statusCode: 409, statusMessage: '任务由 Agent 池处理，请在任务记录中查看进展' })
  }
  await saveMemberInbox(novelId, memberId, context.uiMessages)
  const model = await resolveLanguageModel(context.member.model)
  const startedAt = Date.now()
  const result = streamText({
    model,
    instructions: context.instructions,
    messages: context.messages,
    tools: context.tools,
    stopWhen: stepCountIs(5)
  })
  return result.toUIMessageStreamResponse({
    sendReasoning: true,
    originalMessages: context.uiMessages,
    /** onEnd。 */
    async onEnd({ messages, outcome }) {
      await saveMemberInbox(novelId, memberId, messages)
      const usage = await Promise.resolve(result.totalUsage).catch(() => undefined)
      await recordCall({
        projectId: novelId, taskId: taskId ?? null, role: context.member.role, model: context.member.model,
        inputTokens: usage?.inputTokens ?? 0, outputTokens: usage?.outputTokens ?? 0,
        latencyMs: Date.now() - startedAt, success: outcome.status === 'completed'
      }).catch(error => console.error('调用日志保存失败', error))
    },
    onError: error => error instanceof Error ? error.message : '模型调用失败'
  })
})
