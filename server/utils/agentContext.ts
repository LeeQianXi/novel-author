import {
  convertToModelMessages,
  getToolName,
  isTextUIPart,
  isToolUIPart
} from 'ai'
import type { ModelMessage, ToolSet, UIMessage } from 'ai'
import type {
  SchedulingMember,
  SchedulingMemberDetail
} from '../../app/types/scheduling'
import { getSchedulingGraph, getSchedulingMemberDetail } from '../mock/scheduling'
import type { ActionContext, ActionDefinition } from './actionService'
import { getActionService } from './actionRegistry'
import { buildActionTools } from './actionTools'
import {
  getRoleBindingByProjectRole,
  type RoleBindingModelRefs
} from './roleBindingRepository'

const STATUS_LABELS: Record<string, string> = {
  idle: '空闲',
  running: '执行中',
  waiting: '等待人工',
  paused: '已暂停',
  error: '异常'
}

export interface BuildAgentContextInput {
  novelId: string
  memberId: string
  uiMessages: UIMessage[]
}

export interface AgentContext {
  member: SchedulingMemberDetail
  members: SchedulingMember[]
  actions: readonly ActionDefinition<unknown>[]
  tools: ToolSet
  instructions: string
  messages: ModelMessage[]
}

function buildInstructions(
  member: SchedulingMemberDetail,
  members: SchedulingMember[],
  actions: readonly ActionDefinition<unknown>[],
  binding: RoleBindingModelRefs | null
) {
  const task = member.currentTask
    ? `${member.currentTask}${member.progress !== null ? `（${member.progress}%）` : ''}`
    : '无'
  const roster = members
    .map(item => `- ${item.id}（${item.name}）：${STATUS_LABELS[item.status] ?? item.status}，当前任务：${item.currentTask ?? '无'}`)
    .join('\n')
  const actionList = actions.length
    ? actions.map(action => `- ${action.name}（${action.title}）：${action.description}`).join('\n')
    : '动作列表为空。'
  const actionNames = new Set(actions.map(action => action.name))
  const actionRules = [
    actionNames.has('list_scheduling_members') ? '读取成员状态前先调用 list_scheduling_members。' : '',
    actionNames.has('dispatch_member') || actionNames.has('interrupt_member')
      ? '派发或中断任务前先确认目标成员和任务内容。'
      : '',
    actionNames.has('report_to_leader') ? '任务完成后调用 report_to_leader 向 Leader 汇报进展与结果。' : '',
    '调用动作前确认目标与参数。',
    '工具返回失败时，向用户说明失败原因。只向用户说明工具实际返回的结果和团队中已存在的成员。'
  ].filter(Boolean)
  const noticeLines = member.notices.map((notice) => {
    if (notice.kind === 'leader-report') {
      return `${notice.fromName ?? '成员'}汇报任务 ${notice.taskId}（${notice.taskTitle}）：${notice.note}`
    }
    return `Leader 已对任务 ${notice.taskId}（${notice.taskTitle}）发出软中断。${notice.note}`
  })
  const noticeSections = noticeLines.length
    ? ['## 上下文通知', ...noticeLines.map(line => `- ${line}`)]
    : []
  const sections = [
    '## 身份',
    `你是多 Agent 小说创作系统中的成员「${member.name}」。`,
    `职责：${member.description}。当前状态：${STATUS_LABELS[member.status] ?? member.status}；当前任务：${task}。`,
    binding
      ? `角色绑定权限：${binding.permission || '未配置'}；输出范围：${binding.output || '未配置'}。`
      : '',
    ...noticeSections,
    '## 团队成员',
    roster,
    '## 可调用动作',
    actionList,
    '## 调用规则',
    ...actionRules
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
  const graph = await getSchedulingGraph(input.novelId)
  const actionContext: ActionContext = {
    novelId: input.novelId,
    memberId: member.id,
    role: member.role
  }
  const actions = getActionService().availableTo(member.role)
  const tools = buildActionTools(actions, actionContext)
  const binding = await getRoleBindingByProjectRole(input.novelId, member.role)
  const instructions = buildInstructions(member, graph.members, actions, binding)
  const messages = await buildModelMessages(
    input.uiMessages,
    tools,
    new Set(actions.map(action => action.name))
  )

  return {
    member,
    members: graph.members,
    actions,
    tools,
    instructions,
    messages
  }
}
