<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { TaskStatus } from '~/types/studio'
import {
  useCallLogsQuery,
  useNovelApprovalsQuery,
  useNovelQuery,
  useNovelTasksQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { TASK_STATUS_META } from '~/utils/studio'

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

const tabValues = ['board', 'approvals', 'calls']
const initialTab = typeof route.query.tab === 'string' && tabValues.includes(route.query.tab)
  ? route.query.tab
  : 'board'
const activeTab = ref(initialTab)

const pendingApprovals = computed(() => approvals.value.filter(item => item.status === 'pending'))
const orderedApprovals = computed(() => [
  ...pendingApprovals.value,
  ...approvals.value.filter(item => item.status !== 'pending')
])

const tabs = computed(() => [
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
  if (typeof tab === 'string' && tab !== activeTab.value && tabValues.includes(tab)) {
    activeTab.value = tab
  }
})

async function decide(id: string, decision: 'approved' | 'rejected') {
  await $fetch(`/api/approvals/${id}`, {
    method: 'PATCH',
    body: { decision }
  })
  await Promise.all([
    queryCache.invalidateQueries({ key: queryKeys.approvals(projectId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.dashboard() })
  ])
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
      <div class="space-y-6">
        <UPageGrid>
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </UPageGrid>

        <div>
          <UTabs
            v-model="activeTab"
            :items="tabs"
            color="primary"
            variant="link"
            :ui="{ list: 'w-full' }"
          >
            <template #board>
              <div class="grid gap-4 pt-2 md:grid-cols-2 xl:grid-cols-4">
                <section
                  v-for="column in columns"
                  :key="column.status"
                  class="rounded-2xl border border-default bg-elevated/20"
                >
                  <div class="flex items-center justify-between border-b border-default px-3 py-3">
                    <div class="flex items-center gap-2">
                      <UBadge
                        :color="column.meta.color"
                        variant="subtle"
                        size="sm"
                      >
                        {{ column.meta.label }}
                      </UBadge>
                    </div>
                    <span class="text-xs text-dimmed">
                      {{ tasks.filter(task => task.status === column.status).length }}
                    </span>
                  </div>

                  <div class="p-3">
                    <div
                      v-if="tasks.some(task => task.status === column.status)"
                      class="space-y-3"
                    >
                      <TaskCard
                        v-for="task in tasks.filter(task => task.status === column.status)"
                        :key="task.id"
                        :task="task"
                      />
                    </div>
                    <p
                      v-else
                      class="rounded-lg border border-dashed border-default px-3 py-6 text-center text-xs text-dimmed"
                    >
                      暂无任务
                    </p>
                  </div>
                </section>
              </div>
            </template>

            <template #approvals>
              <div class="pt-2">
                <div
                  v-if="orderedApprovals.length"
                  class="space-y-4"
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
                  class="rounded-2xl border border-dashed border-default px-6 py-14 text-center"
                >
                  <div class="mx-auto grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
                    <UIcon
                      name="i-lucide-check-check"
                      class="size-5"
                    />
                  </div>
                  <p class="mt-3 text-sm font-medium text-highlighted">
                    审批队列为空
                  </p>
                </div>
              </div>
            </template>

            <template #calls>
              <div class="pt-2">
                <div class="overflow-x-auto rounded-2xl border border-default">
                  <table class="w-full min-w-[680px] text-left text-sm">
                    <thead class="border-b border-default bg-elevated/40 text-xs text-dimmed">
                      <tr>
                        <th class="px-4 py-3 font-medium">
                          时间
                        </th>
                        <th class="px-4 py-3 font-medium">
                          任务
                        </th>
                        <th class="px-4 py-3 font-medium">
                          角色 / 模型
                        </th>
                        <th class="px-4 py-3 font-medium">
                          Token（入 / 出）
                        </th>
                        <th class="px-4 py-3 font-medium">
                          耗时
                        </th>
                        <th class="px-4 py-3 font-medium">
                          状态
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-default">
                      <tr
                        v-for="log in logs"
                        :key="log.id"
                        class="transition hover:bg-elevated/40"
                      >
                        <td class="whitespace-nowrap px-4 py-3 text-xs text-dimmed">
                          {{ log.time }}
                        </td>
                        <td class="px-4 py-3 text-default">
                          {{ log.task }}
                        </td>
                        <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                          {{ log.role }} · {{ log.model }}
                        </td>
                        <td class="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted">
                          {{ log.tokens }}
                        </td>
                        <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                          {{ log.latency }}
                        </td>
                        <td class="px-4 py-3">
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
                          class="px-4 py-10 text-center text-sm text-dimmed"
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
