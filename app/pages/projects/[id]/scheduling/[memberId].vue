<!-- 展示角色对话和调度记录。 -->
<script setup lang="ts">
import {
  DefaultChatTransport,
  getToolName,
  isReasoningUIPart,
  isTextUIPart,
  isToolUIPart
} from 'ai'
import type { UIMessage } from 'ai'
import { useChat } from '@ai-sdk/vue'
import { isPartStreaming, isToolStreaming } from '@nuxt/ui/utils/ai'
import type { SchedulingInterventionAction } from '~/types/scheduling'
import {
  useSchedulingConversationQuery,
  useSchedulingMemberQuery
} from '~/composables/useStudioQueries'
import { SCHEDULING_INTERVENTION_LABELS, SCHEDULING_MEMBER_STATUS_META } from '~/utils/scheduling'

const route = useRoute()
const toast = useToast()
const projectId = computed(() => String(route.params.id))
const memberId = computed(() => String(route.params.memberId))

definePageMeta({
  key: route => route.fullPath
})

const memberQuery = useSchedulingMemberQuery(projectId, memberId)
const conversationQuery = useSchedulingConversationQuery(projectId, memberId)
await Promise.all([
  memberQuery.refresh().catch(() => undefined),
  conversationQuery.refresh().catch(() => undefined)
])

const { data: member } = memberQuery

useHead({
  title: () => member.value ? `${member.value.name} · 调度成员` : '调度成员'
})

const statusMeta = computed(() => SCHEDULING_MEMBER_STATUS_META[member.value?.status ?? 'idle'])
const interventionNote = ref('')
const pendingAction = ref<SchedulingInterventionAction | null>(null)
const chatRef = ref<{ scrollToBottom: (smooth?: boolean) => void } | null>(null)

const initialChatMessages = computed<UIMessage[]>(() => {
  const conversation = conversationQuery.data.value
  const target = member.value
  if (!target) return []
  const initial: UIMessage[] = conversation?.messages ?? []
  const history: UIMessage[] = [...target.interventions].reverse().map(item => ({
    id: item.id,
    role: 'user',
    parts: [{
      type: 'text',
      text: item.action === 'message'
        ? item.note
        : `【${SCHEDULING_INTERVENTION_LABELS[item.action]}】${item.note}`
    }]
  }))
  return [...initial, ...history.filter(item => !initial.some(message => message.id === item.id))]
})

/** Chat Part的类型定义。 */
type ChatPart = UIMessage['parts'][number]

const TOOL_LABELS: Record<string, string> = {
  get_novel_overview: '作品概览',
  list_novel_volumes: '卷列表',
  list_volume_chapters: '卷内章节列表',
  get_chapter_detail: '章节详情',
  get_chapter_relations: '章节前文与关联节点',
  get_novel_node: '节点详情',
  list_novel_validation_rules: '校验规则',
  search_novel: '作品语义检索',
  list_scheduling_members: '调度成员角色',
  dispatch_member: '派发任务',
  report_to_leader: '向 Leader 汇报',
  interrupt_member: '软中断成员任务',
  read_current_goal: '当前目标',
  call_agent: '调度成员',
  read_chapter_context: '读取章节上下文',
  check_continuity: '检查连续性',
  extract_state: '抽取状态',
  review_style: '检查语言风格',
  sync_worldbuilding: '同步设定'
}

/** 处理tool 显示名称。
 * @param part - part
 */
function toolLabel(part: ChatPart) {
  if (!isToolUIPart(part)) {
    return ''
  }
  const name = getToolName(part)
  return part.title || TOOL_LABELS[name] || name
}

/** 处理tool State 显示名称。
 * @param part - part
 */
function toolStateLabel(part: ChatPart) {
  if (!isToolUIPart(part)) {
    return ''
  }
  switch (part.state) {
    case 'input-streaming':
      return '生成参数'
    case 'input-available':
      return '执行中'
    case 'approval-requested':
      return '待确认'
    case 'approval-responded':
      return '已确认'
    case 'output-available':
      return '已完成'
    case 'output-error':
      return '执行失败'
    case 'output-denied':
      return '已拒绝'
  }
}

/** 处理tool 加载状态。
 * @param part - part
 */
function toolLoading(part: ChatPart) {
  return isToolUIPart(part)
    && (part.state === 'input-streaming' || part.state === 'input-available')
}

/** 处理tool Failed。
 * @param part - part
 */
function toolFailed(part: ChatPart) {
  return isToolUIPart(part)
    && (part.state === 'output-error' || part.state === 'output-denied')
}

/** 处理tool 输入。
 * @param part - part
 */
function toolInput(part: ChatPart) {
  return isToolUIPart(part) && 'input' in part ? part.input : undefined
}

/** 处理tool 输出。
 * @param part - part
 */
function toolOutput(part: ChatPart) {
  return isToolUIPart(part) && part.state === 'output-available'
    ? part.output
    : undefined
}

/** 处理tool 错误信息 Text。
 * @param part - part
 */
function toolErrorText(part: ChatPart) {
  return isToolUIPart(part) && part.state === 'output-error'
    ? part.errorText
    : ''
}

/** 格式化tool 数据。
 * @param value - 值
 */
function formatToolData(value: unknown) {
  if (typeof value === 'string') {
    return value
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

/** 刷新成员。 */
async function refreshMember() {
  await memberQuery.refresh()
}

/** 处理intervene。
 * @param action - 动作
 * @param note - 备注
 */
async function intervene(action: SchedulingInterventionAction, note?: string) {
  if (!member.value || pendingAction.value) {
    return false
  }
  pendingAction.value = action
  try {
    await $fetch(`/api/novels/${projectId.value}/scheduling/${memberId.value}/interventions`, {
      method: 'POST',
      body: { action, note }
    })
    await refreshMember()
    toast.add({
      title: SCHEDULING_INTERVENTION_LABELS[action],
      color: 'success'
    })
    return true
  } catch (error) {
    toast.add({
      title: '干预失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
    return false
  } finally {
    pendingAction.value = null
  }
}

const {
  messages,
  status,
  error,
  sendMessage: sendChatMessage,
  stop,
  regenerate,
  clearError
} = useChat({
  id: `${projectId.value}:${memberId.value}:${conversationQuery.data.value?.taskId ?? 'no-task'}`,
  messages: initialChatMessages.value,
  transport: new DefaultChatTransport({
    api: `/api/novels/${projectId.value}/scheduling/${memberId.value}/chat`
  }),
  /** 处理on 错误信息。
   * @param modelError - 模型 错误信息
   */
  onError(modelError) {
    toast.add({
      title: '模型调用失败',
      description: modelError.message,
      color: 'error'
    })
  },
  /** onFinish。 */
  onFinish() {
    refreshMember().catch(() => undefined)
  }
})

watch(() => messages.value.length, async () => {
  await nextTick()
  chatRef.value?.scrollToBottom()
})

/** 提交prompt。 */
async function submitPrompt() {
  const note = interventionNote.value.trim()
  if (!note) {
    toast.add({
      title: '请输入干预指令',
      color: 'warning'
    })
    return
  }
  if (status.value === 'submitted' || status.value === 'streaming') {
    return
  }
  if (error.value) {
    clearError()
  }
  interventionNote.value = ''
  try {
    await sendChatMessage({ text: note })
  } catch (submitError) {
    interventionNote.value = note
    if (!error.value) {
      toast.add({
        title: '发送失败',
        description: submitError instanceof Error ? submitError.message : '请稍后重试',
        color: 'error'
      })
    }
  }
}
</script>

<template>
  <UDashboardPanel
    id="scheduling-member-panel"
    :ui="{ body: 'scheduling-member-body' }"
  >
    <template #header>
      <UDashboardNavbar :title="member?.name ?? '调度成员'">
        <template #right>
          <UBadge
            v-if="member"
            :color="statusMeta.color"
            variant="subtle"
          >
            {{ statusMeta.label }}
          </UBadge>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-arrow-left"
            label="返回调度"
            :to="`/projects/${projectId}/scheduling`"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div
        v-if="member"
        class="member-chat-page"
      >
        <UChatMessages
          ref="chatRef"
          :messages="messages"
          :status="status"
          class="member-chat"
          should-scroll-to-bottom
        >
          <template #part="{ part, streaming }">
            <div
              v-if="isTextUIPart(part)"
              class="member-chat__text"
            >
              {{ part.text }}
            </div>
            <UChatReasoning
              v-else-if="isReasoningUIPart(part)"
              :text="part.text"
              :streaming="isPartStreaming(part, streaming)"
              :default-open="true"
            />
            <UChatTool
              v-else-if="isToolUIPart(part)"
              :text="toolLabel(part)"
              :suffix="toolStateLabel(part)"
              :loading="toolLoading(part) || isToolStreaming(part, streaming)"
              :streaming="isToolStreaming(part, streaming)"
              :error="toolFailed(part)"
              :default-open="true"
              icon="i-lucide-wrench"
              variant="card"
            >
              <div class="member-chat-tool">
                <div v-if="toolInput(part) !== undefined">
                  <span class="member-chat-tool__label">输入</span>
                  <pre class="member-chat-tool__data">{{ formatToolData(toolInput(part)) }}</pre>
                </div>
                <div v-if="toolOutput(part) !== undefined">
                  <span class="member-chat-tool__label">结果</span>
                  <pre class="member-chat-tool__data">{{ formatToolData(toolOutput(part)) }}</pre>
                </div>
                <div v-if="toolErrorText(part)">
                  <span class="member-chat-tool__label">错误</span>
                  <pre class="member-chat-tool__data">{{ toolErrorText(part) }}</pre>
                </div>
              </div>
            </UChatTool>
          </template>
        </UChatMessages>

        <UChatPrompt
          v-model="interventionNote"
          placeholder="例如：先保留当前版本，等我看完再继续。"
          :disabled="Boolean(pendingAction)"
          :error="error"
          :maxrows="8"
          class="member-chat-prompt"
          :ui="{ footer: 'flex-wrap' }"
          @submit="submitPrompt"
        >
          <template #footer>
            <div class="member-composer__tools">
              <UButton
                type="button"
                label="中断任务"
                icon="i-lucide-square"
                color="error"
                variant="outline"
                size="sm"
                :loading="pendingAction === 'interrupt'"
                :disabled="Boolean(pendingAction) || !member.currentTask"
                @click="intervene('interrupt')"
              />
            </div>
            <UChatPromptSubmit
              :status="status"
              :disabled="Boolean(pendingAction) || !interventionNote.trim()"
              @stop="stop()"
              @reload="regenerate()"
            />
          </template>
        </UChatPrompt>
      </div>

      <div
        v-else
        class="member-missing"
      >
        <UEmpty
          icon="i-lucide-user-x"
          title="找不到这个调度成员"
          variant="naked"
          :actions="[{
            label: '返回调度管理',
            icon: 'i-lucide-arrow-left',
            to: `/projects/${projectId}/scheduling`
          }]"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>

<style scoped>
.member-chat-page {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  height: calc(100dvh - 3.5rem);
  min-height: 0;
  padding: 1rem;
}

.member-chat {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.75rem 1rem;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
  scrollbar-gutter: stable;
}

.member-chat-prompt {
  flex: 0 0 auto;
}

.member-chat__text {
  line-height: 1.65;
  white-space: pre-wrap;
}

.member-chat-tool {
  display: grid;
  gap: 0.5rem;
}

.member-chat-tool__label {
  display: block;
  margin-bottom: 0.15rem;
  font-size: 0.65rem;
  color: var(--ui-text-dimmed);
}

.member-chat-tool__data {
  margin: 0;
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  line-height: 1.5;
  color: var(--ui-text-muted);
  white-space: pre-wrap;
}

.member-composer__tools {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.member-missing {
  display: grid;
  height: calc(100dvh - 3.5rem);
  min-height: 0;
  place-items: center;
}
</style>
