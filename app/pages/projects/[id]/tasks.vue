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
import { APPROVAL_KIND_META, APPROVAL_RISK_META, TASK_STATUS_META } from '~/utils/studio'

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
        <section class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </section>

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

                  <div class="space-y-3 p-3">
                    <article
                      v-for="task in tasks.filter(task => task.status === column.status)"
                      :key="task.id"
                      class="rounded-xl border border-default bg-default p-3"
                    >
                      <div class="flex items-center gap-2">
                        <UBadge
                          color="neutral"
                          variant="subtle"
                          size="xs"
                        >
                          {{ task.role }}
                        </UBadge>
                        <span class="ml-auto text-[11px] text-dimmed">{{ task.updatedAt }}</span>
                      </div>
                      <p class="mt-2 text-sm font-medium text-highlighted">
                        {{ task.title }}
                      </p>
                      <p class="mt-1 text-xs leading-5 text-muted">
                        {{ task.summary }}
                      </p>
                      <UProgress
                        v-if="task.progress"
                        :model-value="task.progress"
                        size="xs"
                        class="mt-2"
                      />
                      <div class="mt-3 flex items-center gap-1.5 border-t border-default pt-2 text-[11px] text-dimmed">
                        <UIcon
                          name="i-lucide-cpu"
                          class="size-3.5"
                        />
                        {{ task.model }}
                      </div>
                    </article>

                    <p
                      v-if="!tasks.some(task => task.status === column.status)"
                      class="rounded-lg border border-dashed border-default px-3 py-6 text-center text-xs text-dimmed"
                    >
                      暂无任务
                    </p>
                  </div>
                </section>
              </div>
            </template>

            <template #approvals>
              <div class="space-y-4 pt-2">
                <article
                  v-for="item in orderedApprovals"
                  :key="item.id"
                  class="rounded-2xl border border-default p-4"
                  :class="item.status === 'pending' ? 'bg-default' : 'bg-elevated/20'"
                >
                  <div class="flex flex-wrap items-center gap-2">
                    <UBadge
                      color="neutral"
                      variant="subtle"
                      size="sm"
                    >
                      {{ APPROVAL_KIND_META[item.kind] }}
                    </UBadge>
                    <UBadge
                      :color="APPROVAL_RISK_META[item.risk].color"
                      variant="subtle"
                      size="sm"
                    >
                      风险 {{ APPROVAL_RISK_META[item.risk].label }}
                    </UBadge>
                    <span class="ml-auto text-xs text-dimmed">{{ item.createdAt }}</span>
                  </div>

                  <h3 class="mt-3 text-base font-medium text-highlighted">
                    {{ item.title }}
                  </h3>
                  <p class="mt-1.5 text-sm leading-6 text-muted">
                    {{ item.description }}
                  </p>

                  <div class="mt-3 flex flex-wrap gap-2">
                    <div
                      v-for="field in item.diff"
                      :key="field.label"
                      class="rounded-lg bg-elevated/70 px-3 py-1.5 text-xs"
                    >
                      <span class="text-dimmed">{{ field.label }}：</span>
                      <span class="text-default">{{ field.value }}</span>
                    </div>
                  </div>

                  <div class="mt-3 rounded-lg border-l-2 border-primary/50 bg-elevated/40 px-3 py-2 text-xs leading-5 text-muted">
                    证据 · {{ item.evidence }}
                  </div>

                  <div class="mt-4 flex flex-wrap items-center gap-2">
                    <span class="text-[11px] text-dimmed">{{ item.source }}</span>

                    <template v-if="item.status === 'pending'">
                      <UButton
                        class="ml-auto"
                        color="neutral"
                        variant="ghost"
                        size="sm"
                        icon="i-lucide-x"
                        label="驳回"
                        @click="decide(item.id, 'rejected')"
                      />
                      <UButton
                        size="sm"
                        icon="i-lucide-check"
                        label="批准入正典"
                        @click="decide(item.id, 'approved')"
                      />
                    </template>
                    <UBadge
                      v-else
                      class="ml-auto"
                      :color="item.status === 'approved' ? 'success' : 'error'"
                      variant="subtle"
                      size="sm"
                    >
                      {{ item.status === 'approved' ? '已批准' : '已驳回' }}
                    </UBadge>
                  </div>
                </article>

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
                  <p class="mt-1 text-xs text-muted">
                    AI 的章节提交、设定变更与状态抽取会出现在这里。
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
