import { safeValidateUIMessages, stepCountIs, streamText } from 'ai'
import type { UIMessage } from 'ai'
import {
  getSchedulingGraph,
  getSchedulingMemberDetail
} from '../../../../../mock/scheduling'
import { buildActionTools } from '../../../../../utils/actionTools'
import { resolveLanguageModel } from '../../../../../utils/languageModel'
import { registerSchedulingActions } from '../../../../../utils/schedulingActions'
import { readIdParam, readRouteParam } from '../../../../../utils/validation'
import { projectExists } from '../../../../../utils/worksRepository'

const STATUS_LABELS: Record<string, string> = {
  idle: '空闲',
  running: '执行中',
  waiting: '等待人工',
  paused: '已暂停',
  error: '异常'
}

function toModelMessages(messages: UIMessage[]) {
  return messages.flatMap((message) => {
    if (message.role !== 'user' && message.role !== 'assistant') {
      return []
    }
    const content = message.parts
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('\n')
      .trim()
    return content ? [{ role: message.role, content }] : []
  })
}

function buildInstructions(
  member: Awaited<ReturnType<typeof getSchedulingMemberDetail>>,
  members: Awaited<ReturnType<typeof getSchedulingGraph>>['members']
) {
  if (!member) {
    return ''
  }
  const roster = members
    .map(item => `- ${item.id}：${item.name}，状态：${STATUS_LABELS[item.status] ?? item.status}，当前任务：${item.currentTask ?? '无'}`)
    .join('\n')
  return [
    `你是多 Agent 小说创作系统中的成员「${member.name}」。`,
    `职责：${member.description}。当前状态：${STATUS_LABELS[member.status] ?? member.status}；当前任务：${member.currentTask ?? '无'}。`,
    `团队成员：\n${roster}`,
    '你可以调用 action service 提供的工具。读取成员状态前先调用 list_scheduling_members；派发或中断任务前先确认目标成员和任务内容。只有 Leader 拥有派发和中断权限。工具返回失败时，请向用户说明失败原因。',
    '不要编造工具执行结果或不存在的成员。'
  ].join('\n\n')
}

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
  if (!member.model) {
    throw createError({ statusCode: 400, statusMessage: '成员未配置可用的对话模型' })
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
  const modelMessages = toModelMessages(validated.data)
  if (!modelMessages.length) {
    throw createError({ statusCode: 400, statusMessage: '没有可发送的消息' })
  }

  const graph = await getSchedulingGraph(projectId)
  registerSchedulingActions()
  const tools = buildActionTools({
    projectId,
    memberId,
    role: member.role
  })
  if (!Object.keys(tools).length) {
    throw createError({ statusCode: 500, statusMessage: '当前成员没有可用 action' })
  }

  const model = await resolveLanguageModel(member.model)
  const result = streamText({
    model,
    instructions: buildInstructions(member, graph.members),
    messages: modelMessages,
    tools,
    stopWhen: stepCountIs(5)
  })
  return result.toUIMessageStreamResponse({
    sendReasoning: true,
    onError: error => error instanceof Error ? error.message : '模型调用失败'
  })
})
