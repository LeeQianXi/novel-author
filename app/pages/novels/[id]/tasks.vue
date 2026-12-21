<!-- 展示工单、审批和模型调用记录。 -->
<script setup lang="ts">
import type { GoalVo } from '~/types/vo'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const { data: novel } = useNovelQuery(novelId)
const {
  data: goalsData,
  error: goalsQueryError,
  refresh: refreshGoals
} = useNovelGoalsQuery(novelId)
const {
  data: tasks,
  error: tasksQueryError,
  refresh: refreshTasks
} = useNovelTasksQuery(novelId)
const {
  data: chapters,
  error: chaptersQueryError,
  refresh: refreshChapters
} = useNovelChaptersQuery(novelId)
const {
  data: approvals,
  error: approvalsQueryError,
  refresh: refreshApprovals
} = useNovelApprovalsQuery(novelId)
const {
  data: callLogs,
  error: callLogsQueryError,
  refresh: refreshCallLogs
} = useCallLogsQuery()
const { data: settings } = useWorkspaceSettingsQuery()
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)
const goals = computed(() => goalsData.value.goals)
const goalsError = computed(() => (
  goalsQueryError.value ? getErrorMessage(goalsQueryError.value, '加载工单失败') : ''
))
const approvalsError = computed(() => (
  approvalsQueryError.value ? getErrorMessage(approvalsQueryError.value, '加载审批失败') : ''
))
const callLogsError = computed(() => (
  callLogsQueryError.value ? getErrorMessage(callLogsQueryError.value, '加载调用记录失败') : ''
))
const goalMetaError = computed(() => {
  const error = tasksQueryError.value ?? chaptersQueryError.value
  return error ? getErrorMessage(error, '加载任务信息失败') : ''
})
const goalsLoadError = computed(() => goalsError.value || goalMetaError.value)

/** 重试加载工单相关数据。 */
async function retryGoals() {
  await Promise.all([
    refreshGoals(),
    refreshTasks(),
    refreshChapters()
  ])
}

/** 重试加载审批相关数据。 */
async function retryApprovals() {
  await Promise.all([
    refreshApprovals(),
    refreshTasks()
  ])
}

/** 重试加载调用记录。 */
async function retryCallLogs() {
  await refreshCallLogs()
}
const refreshSeconds = computed(() => {
  const value = settings.value.taskRefreshSeconds
  return Number.isInteger(value) && value >= 1 && value <= 60 ? value : 5
})
let refreshTimer: ReturnType<typeof setInterval> | undefined
let refreshTimerMounted = false

/** 按当前刷新间隔启动或重启轮询定时器。 */
function startRefreshTimer() {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = undefined
  }
  refreshTimer = setInterval(() => {
    void Promise.all([
      refreshGoals(),
      refreshTasks(),
      refreshApprovals(),
      refreshCallLogs()
    ])
  }, refreshSeconds.value * 1000)
}

onMounted(() => {
  refreshTimerMounted = true
  startRefreshTimer()
})
watch(refreshSeconds, () => {
  if (refreshTimerMounted) {
    startRefreshTimer()
  }
})
onBeforeUnmount(() => {
  refreshTimerMounted = false
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = undefined
  }
})
const tasksByOrder = computed(() => {
  const grouped = new Map<number, typeof tasks.value>()
  for (const task of tasks.value) {
    if (task.goalId === undefined) continue
    const items = grouped.get(task.goalId) ?? []
    items.push(task)
    grouped.set(task.goalId, items)
  }
  return grouped
})

useHead({ title: () => project.value ? `${project.value.title} · 任务与审批` : '任务与审批' })

const PAGE_TABS = ['goals', 'approvals', 'calls'] as const
/** 页码 Tab的类型定义。 */
type PageTab = typeof PAGE_TABS[number]

/** 判断是否为页码 Tab。
 * @param value - 值
 */
function isPageTab(value: unknown): value is PageTab {
  return typeof value === 'string' && (PAGE_TABS as readonly string[]).includes(value)
}

const queryTab = route.query.tab === 'board' ? 'goals' : route.query.tab
const initialTab: PageTab = isPageTab(queryTab)
  ? queryTab
  : 'goals'
const activeTab = ref<PageTab>(initialTab)

const pendingApprovals = computed(() => approvals.value.filter(item => item.status === 'pending'))
const orderedApprovals = computed(() => [
  ...pendingApprovals.value,
  ...approvals.value.filter(item => item.status !== 'pending')
])

const tabs = computed<{ label: string, value: PageTab, icon: string, slot: PageTab, badge?: number }[]>(() => [
  { label: '工单管理', value: 'goals', icon: 'i-lucide-target', slot: 'goals' },
  { label: '审批队列', value: 'approvals', icon: 'i-lucide-stamp', slot: 'approvals', badge: pendingApprovals.value.length },
  { label: '调用记录', value: 'calls', icon: 'i-lucide-activity', slot: 'calls' }
])

const logs = computed(() => callLogs.value.filter(log => log.novelId === novelId.value))
const stats = computed(() => [
  {
    label: '工单',
    value: goalsQueryError.value ? '—' : String(goals.value.length),
    icon: 'i-lucide-target'
  },
  {
    label: '关联章节',
    value: goalsQueryError.value ? '—' : String(goals.value.filter(goal => goal.chapterId).length),
    icon: 'i-lucide-book-marked'
  },
  {
    label: '待审批',
    value: approvalsQueryError.value ? '—' : String(pendingApprovals.value.length),
    icon: 'i-lucide-stamp'
  },
  {
    label: '调用记录',
    value: callLogsQueryError.value ? '—' : String(logs.value.length),
    icon: 'i-lucide-activity'
  }
])

const chapterTitleMap = computed(() => new Map(chapters.value.map(chapter => [
  String(chapter.id),
  chapter.title
])))

/** 处理工单 章节 标题。
 * @param chapterId - 章节 ID
 */
function goalChapterTitle(chapterId: number | null) {
  if (!chapterId) {
    return '—'
  }
  return chapterTitleMap.value.get(String(chapterId)) ?? `章节 #${chapterId}`
}

watch(activeTab, (tab) => {
  if (route.query.tab !== tab) {
    router.replace({ query: { ...route.query, tab } })
  }
})

watch(() => route.query.tab, (tab) => {
  const nextTab = tab === 'board' ? 'goals' : tab
  if (isPageTab(nextTab) && nextTab !== activeTab.value) {
    activeTab.value = nextTab
  }
})

const { mutateAsync: decideMutation } = useMutation({
  mutation: (input: { id: string, decision: ApprovalDecision }) => $fetch(`/api/novels/${novelId.value}/approvals/${input.id}`, {
    method: 'PATCH',
    body: { decision: input.decision }
  }),
  /** on是否成功。 */
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.approvals(novelId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 处理decide。
 * @param id - ID
 * @param decision - decision
 */
async function decide(id: string, decision: ApprovalDecision) {
  try {
    await decideMutation({ id, decision })
    toast.add({ title: decision === 'approved' ? '已批准章节' : '已驳回提议', color: decision === 'approved' ? 'success' : 'neutral' })
  } catch (error) {
    toast.add({
      title: '审批未完成',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

const goalFormOpen = ref(false)
const editingGoal = ref<GoalVo | null>(null)

const deleteGoalOpen = ref(false)
const deletingGoal = ref<GoalVo | null>(null)

/** 打开工单 Form。
 * @param goal - 工单
 */
function openGoalForm(goal: GoalVo | null = null) {
  editingGoal.value = goal
  goalFormOpen.value = true
}

/** 处理ask Delete 工单。
 * @param goal - 工单
 */
function askDeleteGoal(goal: GoalVo) {
  deletingGoal.value = goal
  deleteGoalOpen.value = true
}

const { mutateAsync: deleteGoalMutation, isLoading: deleteGoalLoading } = useMutation({
  mutation: (goal: GoalVo) => $fetch(`/api/novels/${novelId.value}/goals/${goal.id}`, {
    method: 'DELETE'
  }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.goals(novelId.value) })
})

/** 移除工单。 */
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
  <UDashboardPanel
    v-if="project"
    id="tasks-panel"
  >
    <template #header>
      <UDashboardNavbar title="任务与审批">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            icon="i-lucide-plus"
            label="提交工单"
            @click="openGoalForm()"
          />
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
                <InlineError
                  v-if="goalsLoadError"
                  :title="goalsError ? '加载工单失败' : '加载任务信息失败'"
                  :message="goalsLoadError"
                  class="tab-panel__alert"
                  @retry="retryGoals"
                />

                <div
                  v-if="goals.length"
                  class="goal-table"
                >
                  <div class="goal-table__head">
                    <span>工单</span>
                    <span>关联章节</span>
                    <span>操作</span>
                  </div>
                  <article
                    v-for="goal in goals"
                    :key="goal.id"
                    class="goal-row"
                  >
                    <div class="goal-row__main">
                      <div class="goal-row__title-line">
                        <h3 class="goal-row__title">
                          {{ goal.title }}
                        </h3>
                        <UBadge
                          :color="TASK_STATUS_META[goal.status].color"
                          variant="subtle"
                          size="xs"
                        >
                          {{ TASK_STATUS_META[goal.status].label }}
                        </UBadge>
                      </div>
                      <p class="goal-row__description">
                        {{ goal.description }}
                      </p>
                      <p
                        v-if="goal.summary"
                        class="goal-row__description"
                      >
                        {{ goal.summary }}
                      </p>
                      <details v-if="tasksByOrder.has(goal.id)">
                        <summary>任务记录</summary>
                        <ul>
                          <li
                            v-for="task in tasksByOrder.get(goal.id)"
                            :key="task.id"
                          >
                            {{ task.title }} · {{ TASK_STATUS_META[task.status].label }}
                            <p v-if="task.summary">
                              {{ task.summary }}
                            </p>
                          </li>
                        </ul>
                      </details>
                    </div>
                    <span class="goal-row__chapter">
                      {{ goalChapterTitle(goal.chapterId) }}
                    </span>
                    <div
                      v-if="goal.status === 'queued' && !tasksByOrder.has(goal.id)"
                      class="goal-row__actions"
                    >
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
                    </div>
                  </article>
                </div>

                <div
                  v-else-if="!goalsLoadError"
                  class="goal-empty"
                >
                  <UIcon
                    name="i-lucide-target"
                    class="goal-empty__icon"
                  />
                  <p class="goal-empty__title">
                    尚无工单
                  </p>
                  <p class="goal-empty__hint">
                    点击右上角“提交工单”创建工单，规划者会将其拆解并投入模型池。
                  </p>
                </div>
              </div>
            </template>

            <template #approvals>
              <div class="tab-panel">
                <InlineError
                  v-if="approvalsError"
                  title="加载审批失败"
                  :message="approvalsError"
                  class="tab-panel__alert"
                  @retry="retryApprovals"
                />

                <div
                  v-if="orderedApprovals.length"
                  class="approval-stack"
                >
                  <ApprovalCard
                    v-for="item in orderedApprovals"
                    :key="item.id"
                    :item="item"
                    @decide="decision => decide(item.id, decision)"
                  />
                </div>

                <div
                  v-else-if="!approvalsError"
                  class="empty-state"
                >
                  <div class="empty-state__icon">
                    <UIcon
                      name="i-lucide-check-check"
                      class="task-empty__icon"
                    />
                  </div>
                  <p class="empty-state__title">
                    审批队列为空
                  </p>
                </div>
              </div>
            </template>

            <template #calls>
              <div class="tab-panel">
                <InlineError
                  v-if="callLogsError"
                  title="加载调用记录失败"
                  :message="callLogsError"
                  class="tab-panel__alert"
                  @retry="retryCallLogs"
                />
                <div
                  v-if="logs.length || !callLogsError"
                  class="log-table-wrap"
                >
                  <table class="log-table">
                    <thead>
                      <tr>
                        <th>
                          时间
                        </th>
                        <th>
                          对象
                        </th>
                        <th>
                          身份 / 模型
                        </th>
                        <th>
                          Token（入 / 出）
                        </th>
                        <th>
                          耗时
                        </th>
                        <th>
                          状态
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="log in logs"
                        :key="log.id"
                      >
                        <td class="log-table__time">
                          {{ log.timeLabel }}
                        </td>
                        <td class="log-table__task">
                          {{ log.taskTitle }}
                        </td>
                        <td class="log-table__meta">
                          {{ IDENTITY_LABELS[log.identity] }} · {{ log.model }}
                        </td>
                        <td class="log-table__mono">
                          {{ log.tokensLabel }}
                        </td>
                        <td class="log-table__meta">
                          {{ log.latencyLabel }}
                        </td>
                        <td>
                          <UBadge
                            :color="log.success ? 'success' : 'error'"
                            variant="subtle"
                            size="xs"
                          >
                            {{ log.success ? '成功' : '失败' }}
                          </UBadge>
                        </td>
                      </tr>
                      <tr v-if="!logs.length">
                        <td
                          colspan="6"
                          class="log-table__empty"
                        >
                          暂无
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </template>
          </UTabs>
        </div>
      </div>

      <GoalFormSlideover
        v-model:open="goalFormOpen"
        :novel-id="novelId"
        :goal="editingGoal"
        :chapters="chapters"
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
.goal-table {
  overflow: hidden;
  border: 1px solid var(--ui-border);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
}

.goal-table__head,
.goal-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(7rem, 12rem) auto;
  gap: 1rem;
  align-items: start;
}

.goal-table__head {
  padding: 0.65rem 1rem;
  border-bottom: 1px solid var(--ui-border);
  background-color: var(--ui-bg-muted);
  font-size: 0.72rem;
  color: var(--ui-text-dimmed);
}

.goal-row {
  padding: 0.85rem 1rem;
}

.goal-row + .goal-row {
  border-top: 1px solid var(--ui-border-muted);
}

.goal-row__main {
  min-width: 0;
}

.goal-row__title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.goal-row__title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.goal-row__description {
  margin: 0.35rem 0 0;
  font-size: 0.78rem;
  line-height: 1.55;
  color: var(--ui-text-muted);
  white-space: pre-wrap;
}

.goal-row__chapter {
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--ui-text-muted);
}

.goal-row__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
}

.goal-empty {
  display: grid;
  min-height: 16rem;
  padding: 2rem;
  place-items: center;
  align-content: center;
  gap: 0.4rem;
  border: 1px dashed var(--ui-border);
  border-radius: 0.75rem;
  color: var(--ui-text-muted);
  text-align: center;
}

.goal-empty__icon {
  width: 1.5rem;
  height: 1.5rem;
  color: var(--ui-text-dimmed);
}

.goal-empty__title {
  margin: 0;
  font-size: 0.9rem;
  color: var(--ui-text-highlighted);
}

.goal-empty__hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

@media (max-width: 640px) {
  .goal-table__head {
    display: none;
  }

  .goal-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .goal-row__chapter {
    grid-column: 1 / -1;
  }
}

.tab-panel {
  padding-top: 0.75rem;
}

.tab-panel__alert {
  margin-bottom: 0.75rem;
}

.approval-stack {
  display: grid;
  gap: 1rem;
}

.task-empty__icon {
  width: 1.25rem;
  height: 1.25rem;
}

.log-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--ui-border);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
}

.log-table {
  width: 100%;
  min-width: 42rem;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.85rem;
}

.log-table thead {
  border-bottom: 1px solid var(--ui-border);
  background-color: var(--ui-bg-muted);
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.log-table th {
  padding: 0.75rem 1rem;
  font-weight: 500;
  white-space: nowrap;
}

.log-table td {
  padding: 0.75rem 1rem;
  color: var(--ui-text);
}

.log-table tbody tr + tr {
  border-top: 1px solid var(--ui-border-muted);
}

.log-table tbody tr {
  transition: background-color 0.16s ease;
}

.log-table tbody tr:hover {
  background-color: var(--ui-bg-muted);
}

.log-table__time,
.log-table__meta,
.log-table__mono {
  white-space: nowrap;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
}

.log-table__meta {
  color: var(--ui-text-muted);
}

.log-table__mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.log-table__empty {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  font-size: 0.85rem;
  color: var(--ui-text-dimmed);
  text-align: center;
}
</style>
