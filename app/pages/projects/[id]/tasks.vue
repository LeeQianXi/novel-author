<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { ApprovalDecision, TaskStatus } from '~/types/studio'
import {
  useCallLogsQuery,
  useNovelApprovalsQuery,
  useNovelQuery,
  useNovelTasksQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { ROLE_LABELS, TASK_STATUS_META } from '~/utils/studio'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const tasksQuery = useNovelTasksQuery(projectId)
const approvalsQuery = useNovelApprovalsQuery(projectId)
const callLogsQuery = useCallLogsQuery()
await Promise.all([
  novelQuery.refresh(),
  tasksQuery.refresh(),
  approvalsQuery.refresh(),
  callLogsQuery.refresh()
])
const { data: tasks } = tasksQuery
const { data: approvals } = approvalsQuery
const { data: callLogs } = callLogsQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

useHead({ title: () => project.value ? `${project.value.title} · 任务与审批` : '任务与审批' })

const TASK_TABS = ['board', 'approvals', 'calls'] as const
type TaskTab = typeof TASK_TABS[number]

function isTaskTab(value: unknown): value is TaskTab {
  return typeof value === 'string' && (TASK_TABS as readonly string[]).includes(value)
}

const initialTab: TaskTab = isTaskTab(route.query.tab)
  ? route.query.tab
  : 'board'
const activeTab = ref<TaskTab>(initialTab)

const pendingApprovals = computed(() => approvals.value.filter(item => item.status === 'pending'))
const orderedApprovals = computed(() => [
  ...pendingApprovals.value,
  ...approvals.value.filter(item => item.status !== 'pending')
])

const tabs = computed<{ label: string, value: TaskTab, icon: string, slot: TaskTab, badge?: number }[]>(() => [
  { label: '任务流', value: 'board', icon: 'i-lucide-workflow', slot: 'board' },
  { label: '审批队列', value: 'approvals', icon: 'i-lucide-stamp', slot: 'approvals', badge: pendingApprovals.value.length },
  { label: '调用记录', value: 'calls', icon: 'i-lucide-activity', slot: 'calls' }
])

const stats = computed(() => [
  {
    label: '运行中',
    value: String(tasks.value.filter(task => task.status === 'running').length),
    icon: 'i-lucide-play'
  },
  {
    label: '排队中',
    value: String(tasks.value.filter(task => task.status === 'queued').length),
    icon: 'i-lucide-list-ordered'
  },
  {
    label: '待人工',
    value: String(tasks.value.filter(task => task.status === 'blocked').length),
    icon: 'i-lucide-hand'
  },
  {
    label: '待审批',
    value: String(pendingApprovals.value.length),
    icon: 'i-lucide-stamp'
  }
])

const columns: { status: TaskStatus, meta: typeof TASK_STATUS_META[TaskStatus] }[] = [
  { status: 'queued', meta: TASK_STATUS_META.queued },
  { status: 'running', meta: TASK_STATUS_META.running },
  { status: 'blocked', meta: TASK_STATUS_META.blocked },
  { status: 'done', meta: TASK_STATUS_META.done }
]

const logs = computed(() => callLogs.value.filter(log => log.projectId === projectId.value))

watch(activeTab, (tab) => {
  if (route.query.tab !== tab) {
    router.replace({ query: { ...route.query, tab } })
  }
})

watch(() => route.query.tab, (tab) => {
  if (isTaskTab(tab) && tab !== activeTab.value) {
    activeTab.value = tab
  }
})

const { mutateAsync: decideMutation } = useMutation({
  mutation: (input: { id: string, decision: ApprovalDecision }) => $fetch(`/api/approvals/${input.id}`, {
    method: 'PATCH',
    body: { decision: input.decision }
  }),
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.approvals(projectId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

async function decide(id: string, decision: ApprovalDecision) {
  await decideMutation({ id, decision })
  toast.add({
    title: decision === 'approved' ? '已批准入正典' : '已驳回提议',
    color: decision === 'approved' ? 'success' : 'neutral'
  })
}

function newTaskPlaceholder() {
  toast.add({
    title: '新建任务尚未接入',
    color: 'info'
  })
}
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="tasks-panel"
  >
    <template #header>
      <UDashboardNavbar title="任务与审批">
        <template #right>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-cpu"
            label="模型与角色"
            to="/models"
          />
          <UButton
            icon="i-lucide-plus"
            label="新建任务"
            @click="newTaskPlaceholder"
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
            <template #board>
              <div class="task-board">
                <section
                  v-for="column in columns"
                  :key="column.status"
                  class="task-column"
                  :class="`task-column--${column.status}`"
                >
                  <header class="task-column__head">
                    <UBadge
                      :color="column.meta.color"
                      variant="subtle"
                      size="sm"
                    >
                      {{ column.meta.label }}
                    </UBadge>
                    <span class="task-column__count">
                      {{ tasks.filter(task => task.status === column.status).length }}
                    </span>
                  </header>

                  <div class="task-column__body">
                    <div
                      v-if="tasks.some(task => task.status === column.status)"
                      class="task-column__stack"
                    >
                      <TaskCard
                        v-for="task in tasks.filter(task => task.status === column.status)"
                        :key="task.id"
                        :task="task"
                      />
                    </div>
                    <p
                      v-else
                      class="task-column__empty"
                    >
                      暂无任务
                    </p>
                  </div>
                </section>
              </div>
            </template>

            <template #approvals>
              <div class="tab-panel">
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
                  v-if="!orderedApprovals.length"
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
                <div class="log-table-wrap">
                  <table class="log-table">
                    <thead>
                      <tr>
                        <th>
                          时间
                        </th>
                        <th>
                          任务
                        </th>
                        <th>
                          角色 / 模型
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
                          {{ log.time }}
                        </td>
                        <td class="log-table__task">
                          {{ log.task }}
                        </td>
                        <td class="log-table__meta">
                          {{ ROLE_LABELS[log.role] }} · {{ log.model }}
                        </td>
                        <td class="log-table__mono">
                          {{ log.tokens }}
                        </td>
                        <td class="log-table__meta">
                          {{ log.latency }}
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
    </template>
  </UDashboardPanel>
</template>

<style scoped>
.task-board {
  display: grid;
  gap: 1rem;
  padding-top: 0.75rem;
}

@media (min-width: 768px) {
  .task-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .task-board {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.task-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 14rem;
  overflow: hidden;
  border: 1px solid var(--ui-border-muted);
  border-top: 2px solid var(--ui-border-accented);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-muted);
}

.task-column--running {
  border-top-color: var(--ui-info);
}

.task-column--blocked {
  border-top-color: var(--ui-warning);
}

.task-column--done {
  border-top-color: var(--ui-success);
}

.task-column__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem;
  border-bottom: 1px solid var(--ui-border-muted);
}

.task-column__count {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

.task-column__body {
  padding: 0.75rem;
}

.task-column__stack {
  display: grid;
  gap: 0.75rem;
}

.task-column__empty {
  padding: 1.5rem 0.75rem;
  border: 1px dashed var(--ui-border);
  border-radius: 0.5rem;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
  text-align: center;
}

.tab-panel {
  padding-top: 0.75rem;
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
