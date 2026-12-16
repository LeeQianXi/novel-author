import type { UIMessage } from 'ai'
import type { RoleName } from '../../app/types/studio'
import type {
  SchedulingEdge,
  SchedulingGraph,
  SchedulingIntervention,
  SchedulingInterventionAction,
  SchedulingMember,
  SchedulingMemberDetail,
  SchedulingMemberKind,
  SchedulingMemberStatus,
  SchedulingContextNotice,
  SchedulingNoticeKind
} from '../../app/types/scheduling'
import { listModels } from '../utils/modelCatalog'
import { listRoleBindings } from '../utils/roleBindingRepository'

interface MemberDefinition {
  role: RoleName
  name: string
  description: string
  kind: SchedulingMemberKind
  icon: string
  status: SchedulingMemberStatus
  currentTask: string | null
  progress: number | null
}

const MEMBER_DEFINITIONS: MemberDefinition[] = [
  {
    role: 'lead_editor',
    name: 'Leader / 主编',
    description: '接收任务，决定调用哪些成员',
    kind: 'leader',
    icon: 'i-lucide-target',
    status: 'running',
    currentTask: '第三章 创作调度',
    progress: 46
  },
  {
    role: 'author',
    name: '作者',
    description: '按章节任务起草正文',
    kind: 'agent',
    icon: 'i-lucide-pen-line',
    status: 'running',
    currentTask: '第三章 正文起草',
    progress: 68
  },
  {
    role: 'continuity_reviewer',
    name: '连续性审校',
    description: '检查设定与前文一致性',
    kind: 'agent',
    icon: 'i-lucide-shield-check',
    status: 'waiting',
    currentTask: '第二章 连续性审校',
    progress: 35
  },
  {
    role: 'state_extractor',
    name: '状态抽取',
    description: '抽取人物位置、关系与证据',
    kind: 'agent',
    icon: 'i-lucide-activity',
    status: 'idle',
    currentTask: null,
    progress: null
  },
  {
    role: 'style_editor',
    name: '风格编辑',
    description: '统一对白节奏与叙述视角',
    kind: 'agent',
    icon: 'i-lucide-feather',
    status: 'idle',
    currentTask: null,
    progress: null
  },
  {
    role: 'worldbuilding_manager',
    name: '设定管理',
    description: '维护世界观节点与设定同步',
    kind: 'agent',
    icon: 'i-lucide-globe-2',
    status: 'idle',
    currentTask: null,
    progress: null
  }
]

function toolResult(
  toolCallId: string,
  toolName: string,
  title: string,
  input: unknown,
  output: unknown
): UIMessage['parts'][number] {
  return {
    type: 'dynamic-tool',
    toolName,
    toolCallId,
    title,
    state: 'output-available',
    input,
    output
  }
}

const INITIAL_MESSAGES: Partial<Record<RoleName, UIMessage[]>> = {
  lead_editor: [{
    id: 'lead_editor-initial',
    role: 'assistant',
    parts: [
      { type: 'text', text: '已收到第三章调度请求，正在安排成员。' },
      {
        type: 'reasoning',
        state: 'done',
        text: '先确认第二章审校结果和第三章锚点，再决定并行调用哪些成员。'
      },
      toolResult(
        'lead-call-author',
        'call_agent',
        '调度成员 · 作者',
        { role: 'author', task: '第三章 正文起草' },
        { accepted: true, status: 'running' }
      ),
      toolResult(
        'lead-call-reviewer',
        'call_agent',
        '调度成员 · 连续性审校',
        { role: 'continuity_reviewer', task: '第二章 连续性审校' },
        { accepted: true, status: 'waiting' }
      )
    ]
  }],
  author: [{
    id: 'author-initial',
    role: 'assistant',
    parts: [
      { type: 'text', text: '正在起草第三章正文。' },
      {
        type: 'reasoning',
        state: 'done',
        text: '已加载本章 patch、强制断言和前文摘要，正文将按场景分段生成。'
      },
      toolResult(
        'author-read-context',
        'read_chapter_context',
        '读取章节上下文',
        { chapter: '第三章 北栈桥的来信' },
        { anchors: 6, obligations: 3, previousChapters: 2 }
      )
    ]
  }],
  continuity_reviewer: [{
    id: 'continuity_reviewer-initial',
    role: 'assistant',
    parts: [
      { type: 'text', text: '正在审校第二章连续性，已发现 2 个需要人工确认的点。' },
      {
        type: 'reasoning',
        state: 'done',
        text: '名册缺页与沈知微的位置描述存在冲突，需要对照第三章开场前的状态。'
      },
      toolResult(
        'continuity-check',
        'check_continuity',
        '检查连续性',
        { chapter: '第二章 灯下无影', focus: ['名册缺页', '人物位置'] },
        { issues: 2, severity: 'warning' }
      )
    ]
  }],
  state_extractor: [{
    id: 'state_extractor-initial',
    role: 'assistant',
    parts: [
      { type: 'text', text: '当前空闲，等待下一次状态抽取。' },
      {
        type: 'reasoning',
        state: 'done',
        text: '最近一次抽取已完成；收到新的章节草稿后，会提取人物位置、关系和证据。'
      },
      toolResult(
        'state-extract-last',
        'extract_state',
        '抽取状态',
        { chapter: '第二章 灯下无影' },
        { changes: 3, evidence: 2 }
      )
    ]
  }],
  style_editor: [{
    id: 'style_editor-initial',
    role: 'assistant',
    parts: [
      { type: 'text', text: '当前空闲，等待语言润色任务。' },
      {
        type: 'reasoning',
        state: 'done',
        text: '上一轮润色保留了克制叙述，并统一了对白节奏和视角。'
      },
      toolResult(
        'style-review-last',
        'review_style',
        '检查语言风格',
        { chapter: '第一章 潮声里的名字' },
        { notes: 2 }
      )
    ]
  }],
  worldbuilding_manager: [{
    id: 'worldbuilding_manager-initial',
    role: 'assistant',
    parts: [
      { type: 'text', text: '设定同步待命。' },
      {
        type: 'reasoning',
        state: 'done',
        text: '雾港大潮与旧航线的关联已整理，等待节点更新确认。'
      },
      toolResult(
        'worldbuilding-sync',
        'sync_worldbuilding',
        '同步设定',
        { scope: '雾港' },
        { nodes: 1 }
      )
    ]
  }]
}

interface InternalMember extends SchedulingMember {
  messages: UIMessage[]
  interventions: SchedulingIntervention[]
  pausedFromStatus?: SchedulingMemberStatus
  notices: SchedulingContextNotice[]
}

interface InternalState {
  projectId: string
  leaderId: string
  members: InternalMember[]
  edges: SchedulingEdge[]
  updatedAt: string
}

const states = new Map<string, InternalState>()
let interventionSequence = 0
let noticeSequence = 0

function formatTime(date = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
}

function toPublicMember(member: InternalMember): SchedulingMember {
  return {
    id: member.id,
    role: member.role,
    name: member.name,
    description: member.description,
    kind: member.kind,
    icon: member.icon,
    model: member.model,
    status: member.status,
    currentTask: member.currentTask,
    progress: member.progress
  }
}

function toDetail(member: InternalMember): SchedulingMemberDetail {
  return {
    ...toPublicMember(member),
    messages: member.messages.map(message => structuredClone(message)),
    interventions: member.interventions.map(intervention => ({ ...intervention })),
    notices: member.notices.map(notice => ({ ...notice }))
  }
}

async function ensureState(projectId: string) {
  const existing = states.get(projectId)
  if (existing) {
    return existing
  }
  const [models, bindings] = await Promise.all([
    listModels(),
    listRoleBindings()
  ])
  const chatModels = models.filter(model => !model.caps.includes('Embedding'))
  const projectBindings = bindings.filter(binding => binding.projectId === projectId)
  const members: InternalMember[] = MEMBER_DEFINITIONS.map((definition) => {
    const binding = projectBindings.find(item => item.role === definition.role)
    const boundModel = binding?.primary && chatModels.some(model => model.id === binding.primary)
      ? binding.primary
      : chatModels[0]?.id ?? ''
    return {
      id: definition.role,
      role: definition.role,
      name: definition.name,
      description: definition.description,
      kind: definition.kind,
      icon: definition.icon,
      model: boundModel,
      status: definition.status,
      currentTask: definition.currentTask,
      progress: definition.progress,
      messages: (INITIAL_MESSAGES[definition.role] ?? []).map(message => structuredClone(message)),
      interventions: [],
      notices: []
    }
  })
  const leader = members.find(member => member.kind === 'leader')
  const leaderId = leader?.id ?? ''
  const state: InternalState = {
    projectId,
    leaderId,
    members,
    edges: members
      .filter(member => member.kind === 'agent')
      .map(member => ({
        id: `${leaderId}->${member.id}`,
        from: leaderId,
        to: member.id,
        label: '可调用'
      })),
    updatedAt: formatTime()
  }
  states.set(projectId, state)
  return state
}

function findMember(state: InternalState, memberId: string) {
  return state.members.find(member => member.id === memberId) ?? null
}

async function syncMemberModels(state: InternalState) {
  const bindings = (await listRoleBindings())
    .filter(binding => binding.projectId === state.projectId)
  let changed = false
  for (const member of state.members) {
    const binding = bindings.find(item => item.role === member.role)
    if (binding?.primary && member.model !== binding.primary) {
      member.model = binding.primary
      changed = true
    }
  }
  if (changed) {
    state.updatedAt = formatTime()
  }
}

export async function getSchedulingGraph(projectId: string): Promise<SchedulingGraph> {
  const state = await ensureState(projectId)
  await syncMemberModels(state)
  return {
    projectId,
    leaderId: state.leaderId,
    members: state.members.map(toPublicMember),
    edges: state.edges.map(edge => ({ ...edge })),
    updatedAt: state.updatedAt,
    mode: 'memory'
  }
}

export async function getSchedulingMemberDetail(
  projectId: string,
  memberId: string
): Promise<SchedulingMemberDetail | null> {
  const state = await ensureState(projectId)
  await syncMemberModels(state)
  const member = findMember(state, memberId)
  return member ? toDetail(member) : null
}

export async function updateSchedulingMemberModel(
  projectId: string,
  memberId: string,
  model: string
): Promise<SchedulingMemberDetail | null> {
  const state = await ensureState(projectId)
  const member = findMember(state, memberId)
  if (!member) {
    return null
  }
  member.model = model
  state.updatedAt = formatTime()
  return toDetail(member)
}

export interface SchedulingNoticeInput {
  kind: SchedulingNoticeKind
  taskId: string
  taskTitle: string
  note: string
  fromName?: string
}

export async function pushSchedulingNotice(
  projectId: string,
  memberId: string,
  input: SchedulingNoticeInput
): Promise<SchedulingMemberDetail | null> {
  const state = await ensureState(projectId)
  const member = findMember(state, memberId)
  if (!member) {
    return null
  }
  noticeSequence += 1
  member.notices.push({
    id: `sn-${Date.now()}-${noticeSequence}`,
    ...input
  })
  state.updatedAt = formatTime()
  return toDetail(member)
}

export async function softInterruptSchedulingMember(
  projectId: string,
  memberId: string,
  taskId: string,
  taskTitle: string,
  note: string
): Promise<SchedulingMemberDetail | null> {
  return pushSchedulingNotice(projectId, memberId, {
    kind: 'soft-interrupt',
    taskId,
    taskTitle,
    note
  })
}

export async function clearSchedulingNotices(
  projectId: string,
  memberId: string
): Promise<void> {
  const state = await ensureState(projectId)
  const member = findMember(state, memberId)
  if (member?.notices.length) {
    member.notices = []
    state.updatedAt = formatTime()
  }
}

export async function dispatchSchedulingMember(
  projectId: string,
  memberId: string,
  task: string
): Promise<SchedulingMemberDetail | null> {
  const state = await ensureState(projectId)
  const member = findMember(state, memberId)
  const normalizedTask = task.trim()
  if (!member || !normalizedTask) {
    return null
  }
  member.currentTask = normalizedTask
  member.progress = 0
  member.status = 'running'
  member.pausedFromStatus = undefined
  state.updatedAt = formatTime()
  return toDetail(member)
}

export async function applySchedulingIntervention(
  projectId: string,
  memberId: string,
  action: SchedulingInterventionAction,
  note?: string
): Promise<SchedulingMemberDetail | null> {
  const state = await ensureState(projectId)
  const member = findMember(state, memberId)
  if (!member) {
    return null
  }
  const normalizedNote = note?.trim() ?? ''
  let effectiveNote = normalizedNote
  if (!effectiveNote) {
    switch (action) {
      case 'pause':
        effectiveNote = '人工暂停调度'
        break
      case 'interrupt':
        effectiveNote = '人工中断任务'
        break
      case 'resume':
        effectiveNote = '人工恢复调度'
        break
      case 'retry':
        effectiveNote = '人工重新调度'
        break
      case 'message':
        effectiveNote = '人工干预'
        break
    }
  }
  switch (action) {
    case 'interrupt':
      member.currentTask = null
      member.progress = null
      member.status = 'idle'
      member.pausedFromStatus = undefined
      break
    case 'pause':
      if (member.status !== 'paused') {
        member.pausedFromStatus = member.status
        member.status = 'paused'
      }
      break
    case 'resume':
      if (member.status === 'paused') {
        member.status = member.pausedFromStatus ?? 'idle'
        member.pausedFromStatus = undefined
      }
      break
    case 'retry':
      member.status = member.currentTask ? 'running' : 'idle'
      member.progress = member.currentTask ? 0 : null
      member.pausedFromStatus = undefined
      break
    case 'message':
      break
  }
  interventionSequence += 1
  member.interventions.unshift({
    id: `si-${Date.now()}-${interventionSequence}`,
    action,
    note: effectiveNote,
    createdAt: formatTime()
  })
  state.updatedAt = formatTime()
  return toDetail(member)
}
