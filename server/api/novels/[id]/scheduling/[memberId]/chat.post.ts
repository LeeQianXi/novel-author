import { safeValidateUIMessages, stepCountIs, streamText } from 'ai'
import type { UIMessage } from 'ai'
import { clearSchedulingNotices } from '../../../../../mock/scheduling'
import { buildAgentContext } from '../../../../../utils/agentContext'
import { resolveLanguageModel } from '../../../../../utils/languageModel'
import { readIdParam, readRouteParam } from '../../../../../utils/validation'
import { projectExists } from '../../../../../utils/worksRepository'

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

  const model = await resolveLanguageModel(context.member.model)
  const result = streamText({
    model,
    instructions: context.instructions,
    messages: context.messages,
    tools: context.tools,
    stopWhen: stepCountIs(5),
    onFinish() {
      clearSchedulingNotices(novelId, memberId).catch(() => undefined)
    }
  })
  return result.toUIMessageStreamResponse({
    sendReasoning: true,
    onError: error => error instanceof Error ? error.message : '模型调用失败'
  })
})
