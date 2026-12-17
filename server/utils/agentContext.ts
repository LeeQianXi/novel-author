import {
  convertToModelMessages,
  getToolName,
  isTextUIPart,
  isToolUIPart
} from 'ai'
import type { ModelMessage, ToolSet, UIMessage } from 'ai'
import type { SchedulingMemberDetail } from '../../app/types/scheduling'
import { getSchedulingMemberDetail } from './repository/schedulingRepository.ts'
import type { ActionContext, ActionDefinition } from './actionService'
import { getActionService } from './actionRegistry'
import { buildActionTools } from './actionTools'
import { getRolePrompt } from './rolePrompts'
import { findActiveTaskForRole } from './repository/taskRepository.ts'

export interface BuildAgentContextInput {
  novelId: string
  memberId: string
  uiMessages: UIMessage[]
}

export interface AgentContext {
  member: SchedulingMemberDetail
  actions: readonly ActionDefinition<unknown>[]
  tools: ToolSet
  instructions: string
  messages: ModelMessage[]
  uiMessages: UIMessage[]
  taskId: string | null
}
function buildInstructions(member: SchedulingMemberDetail) {
  const task = member.currentTask
    ? `${member.currentTask}${member.progress !== null ? `（${member.progress}%）` : ''}`
    : '无'
  const sections = [
    getRolePrompt(member.role),
    '## 当前任务',
    `任务：${task}。`,
    '开始或继续任务时检查任务通知，按需读取完成工作所需的资料。'
  ]
  return sections.filter(Boolean).join('\n\n')
}

async function buildModelMessages(
  uiMessages: UIMessage[],
  tools: ToolSet,
  allowedActionNames: ReadonlySet<string>
) {
  // 历史中的推理内容省略；只保留文本和当前角色有权调用的工具调用/结果。
  const filtered = uiMessages.flatMap<UIMessage>((message) => {
    if (message.role !== 'user' && message.role !== 'assistant') {
      return []
    }
    const parts = message.parts.filter(part => (
      isTextUIPart(part)
      || (isToolUIPart(part) && allowedActionNames.has(getToolName(part)))
    ))
    return parts.length ? [{ ...message, parts }] : []
  })
  return convertToModelMessages(filtered, {
    tools,
    ignoreIncompleteToolCalls: true
  })
}

export async function buildAgentContext(
  input: BuildAgentContextInput
): Promise<AgentContext | null> {
  const member = await getSchedulingMemberDetail(input.novelId, input.memberId)
  if (!member) {
    return null
  }
  const task = await findActiveTaskForRole(input.novelId, member.role)
  const goalId = task?.goalId ?? null
  const actionContext: ActionContext = {
    novelId: input.novelId,
    memberId: member.id,
    role: member.role,
    taskId: task?.id ?? null,
    goalId
  }
  const scope = getActionService().forContext(actionContext)
  const actions = scope.actions
  const tools = buildActionTools(scope)
  const instructions = buildInstructions(member)
  const latest = input.uiMessages.at(-1)
  if (!latest || latest.role !== 'user') return null
  const parts = latest.parts.filter(isTextUIPart)
  const history = task ? member.messages : []
  const uiMessages: UIMessage[] = [
    ...history.filter(message => message.id !== latest.id),
    { id: latest.id, role: 'user', parts }
  ]
  const messages = await buildModelMessages(
    uiMessages,
    tools,
    new Set(actions.map(action => action.name))
  )

  return {
    member,
    actions,
    tools,
    instructions,
    uiMessages,
    taskId: task?.id ?? null,
    messages
  }
}
