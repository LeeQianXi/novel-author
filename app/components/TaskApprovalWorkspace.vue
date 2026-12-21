<!-- 展示工单规划、任务执行、检查队列与用户审批，支持作品级和全部作品视图。 -->
<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import {
  checkerApprovalPhase,
  taskQueuePhase,
  userApprovalPhase
} from '#shared/utils/queue'
import type { TaskStatus } from '#shared/types/enums'
import type { ApprovalVo, GoalVo, TaskVo } from '~/types/vo'
import { buildQueueList, QUEUE_PHASE_META } from '~/utils/taskQueue'

const props = defineProps<{
  /** 作品 ID；不传时展示全部作品。 */
  novelId?: string
}>()

const route = useRoute()
const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const scopedNovelId = computed(() => props.novelId ?? '')
const scoped = computed(() => Boolean(scopedNovelId.value))

const { data: currentNovel } = useNovelQuery(() => scopedNovelId.value)
const {
  data: queueData,
  error: queuesQueryError,
  refresh: refreshQueues
} = useQueuesQuery(() => props.novelId)
const { data: settings } = useWorkspaceSettingsQuery()

const projectTitle = computed(() => {
  if (!scopedNovelId.value) return ''
  return currentNovel.value?.title ?? novelStore.getNovel(scopedNovelId.value)?.title ?? ''
})
useHead({ title: () => projectTitle.value ? `${projectTitle.value} · 任务与审批` : '任务与审批' })

const goalBucket = computed(() => queueData.value.goals)
const taskBucket = computed(() => queueData.value.tasks)
const checkerBucket = computed(() => queueData.value.checkerApprovals)
const userApprovalBucket = computed(() => queueData.value.userApprovals)
const pendingApprovalsCount = computed(() => userApprovalBucket.value.statusCounts.pending ?? 0)

const queuesError = computed(() => (
  queuesQueryError.value ? getErrorMessage(queuesQueryError.value, '加载任务与审批失败') : ''
))

/** 重试加载队列。 */
async function retryQueues() {
  await refreshQueues()
}

const refreshSeconds = computed(() => {
  const value = settings.value.taskRefreshSeconds
  return Number.isInteger(value) && value >= 1 && value <= 60 ? value : 5
})

useIntervalFn(() => {
  void refreshQueues()
}, () => refreshSeconds.value * 1000)

const goalsExpanded = ref(false)
const tasksExpanded = ref(false)
const checkerExpanded = ref(false)
const userApprovalsExpanded = ref(false)

const goalList = computed(() => buildQueueList(goalBucket.value, taskQueuePhase, {
  expanded: goalsExpanded.value
}))
const taskList = computed(() => buildQueueList(taskBucket.value, taskQueuePhase, {
  expanded: tasksExpanded.value
}))
const checkerList = computed(() => buildQueueList(checkerBucket.value, checkerApprovalPhase, {
  expanded: checkerExpanded.value
}))
const userApprovalList = computed(() => buildQueueList(userApprovalBucket.value, userApprovalPhase, {
  expanded: userApprovalsExpanded.value
}))

/** 获取工单关联章节的展示名称。 */
function goalChapterTitle(goal: GoalVo) {
  if (!goal.chapterId) {
    return '—'
  }
  return goal.chapterTitle ?? `章节 #${goal.chapterId}`
}

/** 获取任务来源的展示文案。 */
function taskSourceLabel(task: TaskVo) {
  const parts: string[] = []
  if (task.goalId !== null) {
    parts.push(task.goalTitle ? `工单「${task.goalTitle}」` : `工单 #${task.goalId}`)
  }
  if (task.chapterId !== null) {
    parts.push(task.chapterTitle ? `章节「${task.chapterTitle}」` : `章节 #${task.chapterId}`)
  }
  return parts.length ? parts.join(' · ') : '直接创建'
}

/** 获取队列条目的作品展示名称。 */
function queueNovelTitle(novelId: string, novelTitle?: string) {
  return novelTitle ?? novelStore.getNovel(novelId)?.title ?? '未知作品'
}

/** 生成作品任务页对应分页的链接。 */
function novelTasksPath(novelId: string, tab: PageTab = 'goals') {
  return `/novels/${novelId}/tasks?tab=${tab}`
}

const TAB_ITEMS = [
  { label: '工单规划', value: 'goals', icon: 'i-lucide-target', slot: 'goals' },
  { label: '任务执行', value: 'tasks', icon: 'i-lucide-workflow', slot: 'tasks' },
  { label: '检查队列', value: 'checker', icon: 'i-lucide-shield-check', slot: 'checker' },
  { label: '用户审批', value: 'approvals', icon: 'i-lucide-stamp', slot: 'approvals' }
] as const satisfies readonly TabsItem[]
/** 页码 Tab 的类型定义。 */
type PageTab = typeof TAB_ITEMS[number]['value']
const PAGE_TABS = TAB_ITEMS.map(item => item.value)

/** 判断是否为页码 Tab。
 * @param value - 值
 */
function isPageTab(value: unknown): value is PageTab {
  return typeof value === 'string' && (PAGE_TABS as readonly string[]).includes(value)
}

/** 将旧查询参数归一化为当前四类分页。
 * @param value - 路由查询值
 */
function resolveTab(value: unknown): PageTab {
  if (value === 'board') return 'goals'
  if (isPageTab(value)) return value
  return 'goals'
}

const activeTab = computed<PageTab>({
  get: () => resolveTab(route.query.tab),
  set: (tab) => {
    if (tab === resolveTab(route.query.tab)) return
    void router.replace({ query: { ...route.query, tab } })
  }
})

const tabs = computed<TabsItem[]>(() => TAB_ITEMS.map(item => (
  item.value === 'approvals' && pendingApprovalsCount.value > 0
    ? { ...item, badge: pendingApprovalsCount.value }
    : item
)))

const stats = computed(() => [
  {
    label: '工单',
    value: queuesQueryError.value ? '—' : String(goalBucket.value.total),
    icon: 'i-lucide-target'
  },
  {
    label: '任务',
    value: queuesQueryError.value ? '—' : String(taskBucket.value.total),
    icon: 'i-lucide-workflow'
  },
  {
    label: '检查队列',
    value: queuesQueryError.value ? '—' : String(checkerBucket.value.total),
    icon: 'i-lucide-shield-check'
  },
  {
    label: '待我审批',
    value: queuesQueryError.value ? '—' : String(pendingApprovalsCount.value),
    icon: 'i-lucide-stamp'
  }
])

const { mutateAsync: decideMutation } = useMutation({
  mutation: (input: { novelId: string, id: string, decision: ApprovalDecision }) => $fetch(`/api/novels/${input.novelId}/approvals/${input.id}`, {
    method: 'PATCH',
    body: { decision: input.decision }
  }),
  /** 处理审批决定成功后的缓存刷新。 */
  onSuccess(_result, input) {
    void Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.approvals(input.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.queues(input.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.queues() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

const deciding = ref<{ id: string, decision: ApprovalDecision } | null>(null)

/** 获取审批条目正在提交的决定。 */
function decidingDecision(item: ApprovalVo): ApprovalDecision | null {
  return deciding.value?.id === item.id ? deciding.value.decision : null
}

/** 提交用户审批决定。 */
async function decide(item: ApprovalVo, decision: ApprovalDecision) {
  if (deciding.value) {
    return
  }
  deciding.value = { id: item.id, decision }
  try {
    await decideMutation({ novelId: item.novelId, id: item.id, decision })
    toast.add({
      title: decision === 'approved' ? '已批准章节' : '已驳回提议',
      color: decision === 'approved' ? 'success' : 'neutral'
    })
  } catch (error) {
    toast.add({
      title: '审批未完成',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  } finally {
    deciding.value = null
  }
}

const RETRYABLE_TASK_STATUSES: readonly TaskStatus[] = ['blocked', 'failed', 'cancelled']
const CANCELLABLE_TASK_STATUSES: readonly TaskStatus[] = ['queued', 'running', 'blocked', 'paused']

/** 判断任务类状态是否可重试。 */
function canRetryTaskStatus(status: TaskStatus) {
  return RETRYABLE_TASK_STATUSES.includes(status)
}

/** 判断任务类状态是否可取消。 */
function canCancelTaskStatus(status: TaskStatus) {
  return CANCELLABLE_TASK_STATUSES.includes(status)
}

type QueueEntryKind = 'goal' | 'task' | 'approval'
type QueueAction = 'retry' | 'cancel'
interface QueueControlInput {
  novelId: string
  kind: QueueEntryKind
  id: string | number
  action: QueueAction
}

const actingKey = ref<string | null>(null)

/** 生成队列操作加载键。 */
function actionKey(kind: QueueEntryKind, id: string | number, action: QueueAction) {
  return `${kind}:${id}:${action}`
}

/** 判断某个队列操作是否正在执行。 */
function actionLoading(kind: QueueEntryKind, id: string | number, action: QueueAction) {
  return actingKey.value === actionKey(kind, id, action)
}

/** 判断某个队列操作是否应因其他操作执行中而禁用。 */
function actionDisabled(kind: QueueEntryKind, id: string | number, action: QueueAction) {
  return Boolean(actingKey.value) && !actionLoading(kind, id, action)
}

const { mutateAsync: controlMutation } = useMutation({
  mutation: (input: QueueControlInput) => {
    const base = input.kind === 'goal'
      ? `/api/novels/${input.novelId}/goals/${input.id}`
      : input.kind === 'task'
        ? `/api/novels/${input.novelId}/tasks/${input.id}`
        : `/api/novels/${input.novelId}/approvals/${input.id}`
    return $fetch(`${base}/${input.action}`, { method: 'POST' })
  },
  /** 处理队列操作成功后的缓存刷新。 */
  onSuccess(_result, input) {
    void Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.goals(input.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.tasks(input.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.approvals(input.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.queues(input.novelId) }),
      queryCache.invalidateQueries({ key: queryKeys.queues() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 重试或取消队列对象。 */
async function runQueueControl(
  kind: QueueEntryKind,
  item: { novelId: string, id: string | number, hasTasks?: boolean },
  action: QueueAction
) {
  if (actingKey.value) {
    return
  }
  actingKey.value = actionKey(kind, item.id, action)
  try {
    await controlMutation({
      novelId: item.novelId,
      kind,
      id: item.id,
      action
    })
    const label = kind === 'goal' ? '目标' : kind === 'task' ? '任务' : '审批'
    toast.add({
      title: action === 'retry'
        ? `已重试${label}`
        : kind === 'goal' && item.hasTasks
          ? '已取消目标及其未完成任务'
          : `已取消${label}`,
      color: action === 'retry' ? 'success' : 'neutral'
    })
  } catch (error) {
    toast.add({
      title: action === 'retry' ? '重试失败' : '取消失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  } finally {
    actingKey.value = null
  }
}

/** 获取审批条目正在执行的操作。 */
function approvalBusyAction(item: ApprovalVo): QueueAction | null {
  if (actionLoading('approval', item.id, 'retry')) {
    return 'retry'
  }
  if (actionLoading('approval', item.id, 'cancel')) {
    return 'cancel'
  }
  return null
}

const goalFormOpen = ref(false)
const editingGoal = ref<GoalVo | null>(null)
const deleteGoalOpen = ref(false)
const deletingGoal = ref<GoalVo | null>(null)

/** 打开工单表单。
 * @param goal - 待编辑工单；为空时新建
 */
function openGoalForm(goal: GoalVo | null = null) {
  editingGoal.value = goal
  goalFormOpen.value = true
}

/** 打开工单删除确认。
 * @param goal - 待删除工单
 */
function askDeleteGoal(goal: GoalVo) {
  deletingGoal.value = goal
  deleteGoalOpen.value = true
}

const { mutateAsync: deleteGoalMutation, isLoading: deleteGoalLoading } = useMutation({
  mutation: (goal: GoalVo) => $fetch(`/api/novels/${scopedNovelId.value}/goals/${goal.id}`, {
    method: 'DELETE'
  }),
  /** 处理删除工单成功后的缓存刷新。 */
  onSuccess() {
    void Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.goals(scopedNovelId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.queues(scopedNovelId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.queues() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 删除当前选中的工单。 */
async function removeGoal() {
  if (!deletingGoal.value) {
    return
  }
  const goal = deletingGoal.value
  try {
    await deleteGoalMutation(goal)
    toast.add({
      title: `已删除目标「${goal.title}」`,
      color: 'success'
    })
    deleteGoalOpen.value = false
    deletingGoal.value = null
  } catch (error) {
    toast.add({
      title: '删除目标失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}
</script>

<template>
  <UDashboardPanel id="tasks-panel">
    <template #header>
      <UDashboardNavbar title="任务与审批">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            v-if="scoped"
            icon="i-lucide-plus"
            label="提交工单"
            @click="openGoalForm()"
          />
          <UBadge
            v-else
            color="neutral"
            variant="subtle"
            size="sm"
          >
            全部作品
          </UBadge>
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="page-stack">
        <div class="metric-grid">
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </div>

        <InlineError
          v-if="queuesError"
          title="加载任务与审批失败"
          :message="queuesError"
          @retry="retryQueues"
        />

        <div class="task-tabs">
          <UTabs
            v-model="activeTab"
            :items="tabs"
            color="primary"
            variant="link"
            :ui="{ list: 'w-full' }"
          >
            <template #goals>
              <div class="tab-panel">
                <QueueSection
                  title="工单规划队列"
                  icon="i-lucide-target"
                  hint="规划者按提交先后领取工单并拆解为任务。"
                  :total="goalList.total"
                  :loaded-count="goalList.loadedCount"
                  :phase-counts="goalList.counts"
                  :expanded="goalsExpanded"
                  :has-error="Boolean(queuesQueryError)"
                  empty-title="尚无工单"
                  empty-text="在作品页点击“提交工单”创建工单，规划者会将其拆解并投入模型池。"
                  @toggle="goalsExpanded = !goalsExpanded"
                >
                  <article
                    v-for="goal in goalList.visible"
                    :key="goal.id"
                    class="queue-row"
                    :data-phase="taskQueuePhase(goal.status)"
                  >
                    <div class="queue-row__main">
                      <div class="queue-row__title-line">
                        <h3 class="queue-row__title">
                          {{ goal.title }}
                        </h3>
                        <UBadge
                          :color="TASK_STATUS_META[goal.status].color"
                          variant="subtle"
                          size="xs"
                        >
                          {{ TASK_STATUS_META[goal.status].label }}
                        </UBadge>
                        <NuxtLink
                          v-if="!scoped"
                          :to="novelTasksPath(goal.novelId, 'goals')"
                          class="queue-row__novel"
                        >
                          {{ queueNovelTitle(goal.novelId, goal.novelTitle) }}
                        </NuxtLink>
                      </div>
                      <p class="queue-row__description">
                        {{ goal.description }}
                      </p>
                      <p
                        v-if="goal.summary"
                        class="queue-row__description"
                      >
                        {{ goal.summary }}
                      </p>
                      <p class="queue-row__meta-line">
                        关联章节 · {{ goalChapterTitle(goal) }}
                      </p>
                    </div>

                    <div class="queue-row__side">
                      <span
                        class="queue-row__phase"
                        :data-phase="taskQueuePhase(goal.status)"
                      >
                        {{ QUEUE_PHASE_META[taskQueuePhase(goal.status)].label }}
                      </span>
                      <time class="queue-row__time">提交 {{ goal.createdAtLabel }}</time>
                      <time
                        v-if="taskQueuePhase(goal.status) === 'completed'"
                        class="queue-row__time"
                      >
                        完成 {{ goal.updatedAtLabel }}
                      </time>
                      <div
                        v-if="(scoped && goal.status === 'queued' && !goal.hasTasks) || canRetryTaskStatus(goal.status) || canCancelTaskStatus(goal.status)"
                        class="queue-row__actions"
                      >
                        <template v-if="scoped && goal.status === 'queued' && !goal.hasTasks">
                          <UButton
                            icon="i-lucide-pencil"
                            color="neutral"
                            variant="ghost"
                            size="sm"
                            aria-label="编辑目标"
                            @click="openGoalForm(goal)"
                          />
                          <UButton
                            icon="i-lucide-trash-2"
                            color="error"
                            variant="ghost"
                            size="sm"
                            aria-label="删除目标"
                            @click="askDeleteGoal(goal)"
                          />
                        </template>
                        <UButton
                          v-if="canRetryTaskStatus(goal.status)"
                          icon="i-lucide-rotate-ccw"
                          color="primary"
                          variant="ghost"
                          size="sm"
                          label="重试"
                          :loading="actionLoading('goal', goal.id, 'retry')"
                          :disabled="actionDisabled('goal', goal.id, 'retry')"
                          @click="runQueueControl('goal', goal, 'retry')"
                        />
                        <UButton
                          v-if="canCancelTaskStatus(goal.status)"
                          icon="i-lucide-square"
                          color="neutral"
                          variant="ghost"
                          size="sm"
                          label="取消"
                          :loading="actionLoading('goal', goal.id, 'cancel')"
                          :disabled="actionDisabled('goal', goal.id, 'cancel')"
                          @click="runQueueControl('goal', goal, 'cancel')"
                        />
                      </div>
                    </div>
                  </article>
                </QueueSection>
              </div>
            </template>

            <template #tasks>
              <div class="tab-panel">
                <QueueSection
                  title="任务执行队列"
                  icon="i-lucide-workflow"
                  hint="执行者按入队顺序领取任务，检查退回的任务会重新排队。"
                  :total="taskList.total"
                  :loaded-count="taskList.loadedCount"
                  :phase-counts="taskList.counts"
                  :expanded="tasksExpanded"
                  :has-error="Boolean(queuesQueryError)"
                  empty-title="尚无任务"
                  empty-text="工单被规划者拆解后的任务，或章节页“生成草稿”创建的任务，会出现在这里进入执行队列。"
                  @toggle="tasksExpanded = !tasksExpanded"
                >
                  <article
                    v-for="task in taskList.visible"
                    :key="task.id"
                    class="queue-row"
                    :data-phase="taskQueuePhase(task.status)"
                  >
                    <div class="queue-row__main">
                      <div class="queue-row__title-line">
                        <h3 class="queue-row__title">
                          {{ task.title }}
                        </h3>
                        <UBadge
                          :color="TASK_STATUS_META[task.status].color"
                          variant="subtle"
                          size="xs"
                        >
                          {{ TASK_STATUS_META[task.status].label }}
                        </UBadge>
                        <NuxtLink
                          v-if="!scoped"
                          :to="novelTasksPath(task.novelId, 'tasks')"
                          class="queue-row__novel"
                        >
                          {{ queueNovelTitle(task.novelId, task.novelTitle) }}
                        </NuxtLink>
                      </div>
                      <p class="queue-row__meta-line">
                        来源 · {{ taskSourceLabel(task) }}
                      </p>
                      <p
                        v-if="task.summary"
                        class="queue-row__description"
                      >
                        {{ task.summary }}
                      </p>
                      <UProgress
                        v-if="task.progress !== undefined"
                        :model-value="task.progress"
                        size="xs"
                        class="queue-row__progress"
                      />
                    </div>

                    <div class="queue-row__side">
                      <span
                        class="queue-row__phase"
                        :data-phase="taskQueuePhase(task.status)"
                      >
                        {{ QUEUE_PHASE_META[taskQueuePhase(task.status)].label }}
                      </span>
                      <time class="queue-row__time">创建 {{ task.createdAtLabel }}</time>
                      <time class="queue-row__time">更新 {{ task.updatedAtLabel }}</time>
                      <span
                        v-if="task.progress !== undefined"
                        class="queue-row__time"
                      >
                        进度 {{ task.progress }}%
                      </span>
                      <div
                        v-if="canRetryTaskStatus(task.status) || canCancelTaskStatus(task.status)"
                        class="queue-row__actions"
                      >
                        <UButton
                          v-if="canRetryTaskStatus(task.status)"
                          icon="i-lucide-rotate-ccw"
                          color="primary"
                          variant="ghost"
                          size="sm"
                          label="重试"
                          :loading="actionLoading('task', task.id, 'retry')"
                          :disabled="actionDisabled('task', task.id, 'retry')"
                          @click="runQueueControl('task', task, 'retry')"
                        />
                        <UButton
                          v-if="canCancelTaskStatus(task.status)"
                          icon="i-lucide-square"
                          color="neutral"
                          variant="ghost"
                          size="sm"
                          label="取消"
                          :loading="actionLoading('task', task.id, 'cancel')"
                          :disabled="actionDisabled('task', task.id, 'cancel')"
                          @click="runQueueControl('task', task, 'cancel')"
                        />
                      </div>
                    </div>
                  </article>
                </QueueSection>
              </div>
            </template>

            <template #checker>
              <div class="tab-panel">
                <QueueSection
                  title="检查队列"
                  icon="i-lucide-shield-check"
                  hint="检查者核验任务提案；通过后进入用户审批，退回后原任务重新入队。"
                  :total="checkerList.total"
                  :loaded-count="checkerList.loadedCount"
                  :phase-counts="checkerList.counts"
                  :expanded="checkerExpanded"
                  :has-error="Boolean(queuesQueryError)"
                  empty-title="检查队列为空"
                  empty-text="任务执行完成后会生成提案，由检查者审核后送入用户审批。"
                  @toggle="checkerExpanded = !checkerExpanded"
                >
                  <ApprovalCard
                    v-for="item in checkerList.visible"
                    :key="item.id"
                    :item="item"
                    :phase="checkerApprovalPhase(item.status)"
                    :novel-title="scoped ? undefined : queueNovelTitle(item.novelId, item.novelTitle)"
                    :novel-to="scoped ? undefined : novelTasksPath(item.novelId, 'checker')"
                    :busy-action="approvalBusyAction(item)"
                    @retry="runQueueControl('approval', item, 'retry')"
                    @cancel="runQueueControl('approval', item, 'cancel')"
                  />
                </QueueSection>
              </div>
            </template>

            <template #approvals>
              <div class="tab-panel">
                <QueueSection
                  title="用户审批队列"
                  icon="i-lucide-stamp"
                  hint="检查通过的变更在此等待你批准或驳回，历史审批按完成时间倒序保留。"
                  :total="userApprovalList.total"
                  :loaded-count="userApprovalList.loadedCount"
                  :phase-counts="userApprovalList.counts"
                  :expanded="userApprovalsExpanded"
                  :has-error="Boolean(queuesQueryError)"
                  empty-title="没有待处理的审批"
                  empty-text="检查通过的章节与变更会出现在这里等待确认。"
                  @toggle="userApprovalsExpanded = !userApprovalsExpanded"
                >
                  <ApprovalCard
                    v-for="item in userApprovalList.visible"
                    :key="item.id"
                    :item="item"
                    :phase="userApprovalPhase(item.status)"
                    :novel-title="scoped ? undefined : queueNovelTitle(item.novelId, item.novelTitle)"
                    :novel-to="scoped ? undefined : novelTasksPath(item.novelId, 'approvals')"
                    :deciding="decidingDecision(item)"
                    @decide="decision => decide(item, decision)"
                  />
                </QueueSection>
              </div>
            </template>
          </UTabs>
        </div>
      </div>

      <GoalFormSlideover
        v-if="scoped"
        v-model:open="goalFormOpen"
        :novel-id="scopedNovelId"
        :goal="editingGoal"
      />

      <UModal
        v-model:open="deleteGoalOpen"
        title="删除目标"
      >
        <template #body>
          <p
            v-if="deletingGoal"
            class="text-sm leading-6 text-default"
          >
            删除目标「{{ deletingGoal.title }}」后，将从作品移除该目标。
          </p>
        </template>
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="deleteGoalLoading"
              @click="deleteGoalOpen = false"
            />
            <UButton
              color="error"
              icon="i-lucide-trash-2"
              label="删除目标"
              :loading="deleteGoalLoading"
              @click="removeGoal"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>

<style scoped>
.tab-panel {
  padding-top: 0.75rem;
}

.queue-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.5rem 1rem;
  align-items: start;
  padding: 0.9rem 1rem;
}

.queue-row + .queue-row {
  border-top: 1px solid var(--ui-border-muted);
}

.queue-row__main {
  display: grid;
  gap: 0.35rem;
  min-width: 0;
}

.queue-row__title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.queue-row__title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.queue-row__novel {
  font-size: 0.72rem;
  color: var(--ui-primary);
  text-decoration: none;
}

.queue-row__novel:hover {
  text-decoration: underline;
}

.queue-row__description {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--ui-text-muted);
  white-space: pre-wrap;
}

.queue-row__meta-line {
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.6;
  color: var(--ui-text-dimmed);
}

.queue-row__progress {
  max-width: 22rem;
  margin-top: 0.15rem;
}

.queue-row__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
  font-size: 0.72rem;
  color: var(--ui-text-dimmed);
}

.queue-row__phase {
  color: var(--ui-text-muted);
}

.queue-row__phase[data-phase="processing"] {
  color: var(--ui-info);
}

.queue-row__phase[data-phase="completed"] {
  color: var(--ui-success);
}

.queue-row__time {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.queue-row__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
  margin-top: 0.25rem;
}

@media (max-width: 640px) {
  .queue-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .queue-row__side {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.6rem;
  }

  .queue-row__actions {
    margin-top: 0;
  }
}
</style>
