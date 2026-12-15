<script setup lang="ts">
import type { SemanticColor, TaskStatus } from '~/types/studio'
import { TASK_STATUS_META } from '~/utils/studio'

interface CallLog {
  id: string
  projectId: string
  time: string
  task: string
  role: string
  model: string
  tokens: string
  latency: string
  success: boolean
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))
const tasks = computed(() => store.tasksOf(projectId.value))
const approvals = computed(() => store.approvalsOf(projectId.value))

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
    hint: '可暂停、重试与崩溃恢复',
    icon: 'i-lucide-play'
  },
  {
    label: '排队中',
    value: String(tasks.value.filter(task => task.status === 'queued').length),
    hint: '由 pg-boss 消费者调度',
    icon: 'i-lucide-list-ordered'
  },
  {
    label: '待人工',
    value: String(tasks.value.filter(task => task.status === 'blocked').length),
    hint: '人工关卡是正式状态',
    icon: 'i-lucide-hand'
  },
  {
    label: '待审批',
    value: String(pendingApprovals.value.length),
    hint: '只有用户拥有正典写权限',
    icon: 'i-lucide-stamp'
  }
])

const columns: { status: TaskStatus, meta: typeof TASK_STATUS_META[TaskStatus] }[] = [
  { status: 'queued', meta: TASK_STATUS_META.queued },
  { status: 'running', meta: TASK_STATUS_META.running },
  { status: 'blocked', meta: TASK_STATUS_META.blocked },
  { status: 'done', meta: TASK_STATUS_META.done }
]

const riskColor: Record<'低' | '中' | '高', SemanticColor> = {
  低: 'neutral',
  中: 'warning',
  高: 'error'
}

const callLogs: CallLog[] = [
  { id: 'log-1', projectId: 'wugang', time: '今天 01:02', task: '第三章 正文起草', role: '作者', model: 'gpt-4.1', tokens: '12.4k / 3.1k', latency: '48.2s', success: true },
  { id: 'log-2', projectId: 'wugang', time: '今天 00:58', task: '第二章 连续性审校', role: '连续性审校', model: 'claude-sonnet-4', tokens: '8.7k / 1.6k', latency: '21.4s', success: true },
  { id: 'log-3', projectId: 'wugang', time: '昨天 23:40', task: '第四章 锚点规划', role: '规划 / 主编', model: 'claude-sonnet-4', tokens: '6.2k / 2.3k', latency: '31.8s', success: true },
  { id: 'log-4', projectId: 'wugang', time: '昨天 22:15', task: '第二章 状态抽取', role: '状态抽取', model: 'gpt-4.1-mini', tokens: '4.8k / 0.9k', latency: '9.6s', success: false },
  { id: 'log-5', projectId: 'shanhai', time: '昨天 18:22', task: '世界观同步', role: '设定 / 节点管理', model: 'claude-sonnet-4', tokens: '3.1k / 1.2k', latency: '14.2s', success: true },
  { id: 'log-6', projectId: 'qiri', time: '3 天前 09:10', task: '卷末复盘', role: '连续性审校', model: 'claude-sonnet-4', tokens: '15.6k / 2.8k', latency: '52.7s', success: true }
]

const logs = computed(() => callLogs.filter(log => log.projectId === projectId.value))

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

function decide(id: string, decision: 'approved' | 'rejected') {
  store.decideApproval(id, decision)
  toast.add({
    title: decision === 'approved' ? '已批准入正典' : '已驳回提议',
    description: decision === 'approved' ? '演示模式：正典对象已在当前会话中更新。' : '演示模式：提议已驳回，原文保持不变。',
    color: decision === 'approved' ? 'success' : 'neutral'
  })
}

function newTaskPlaceholder() {
  toast.add({
    title: '新建任务尚未接入',
    description: '页面骨架阶段：后续将支持选择角色、绑定模型与编排 DAG 工作流。',
    color: 'info'
  })
}
</script>

<template>
  <div
    v-if="project"
    class="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8"
  >
    <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-[11px] tracking-[0.18em] text-dimmed">
          AI TEAM &amp; APPROVALS
        </p>
        <h1 class="mt-2 font-serif text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
          任务与审批
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
          显式 DAG 编排的 AI 团队与正式审批关卡：任务产出结构化产物，AI 只能提议，用户拥有唯一正典写权限。
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap gap-2">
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
      </div>
    </div>

    <section class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard
        v-for="stat in stats"
        :key="stat.label"
        :label="stat.label"
        :value="stat.value"
        :hint="stat.hint"
        :icon="stat.icon"
      />
    </section>

    <div class="mt-6">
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
                  {{ item.kind }}
                </UBadge>
                <UBadge
                  :color="riskColor[item.risk]"
                  variant="subtle"
                  size="sm"
                >
                  风险 {{ item.risk }}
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
                      还没有调用记录。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="mt-3 text-[11px] text-dimmed">
              调用记录用于回放、对比与成本追踪；当前为演示数据。
            </p>
          </div>
        </template>
      </UTabs>
    </div>
  </div>
</template>
