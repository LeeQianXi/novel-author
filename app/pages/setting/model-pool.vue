<!-- 按角色配置全局模型池的模型与副本数。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ModelPoolEntryVo } from '~/types/vo'

useHead({ title: '工作台设置 · 模型池' })

const toast = useToast()
const queryCache = useQueryCache()

const activeRole = ref<AgentIdentity>('planner')

const {
  data: models,
  error: modelsQueryError,
  refresh: refreshModels
} = useModelsQuery()
const {
  data: modelPool,
  error: poolQueryError,
  refresh: refreshPool
} = useModelPoolQuery()
const {
  data: queueData,
  error: queuesQueryError,
  refresh: refreshQueues
} = useQueuesQuery()
const { data: settings } = useWorkspaceSettingsQuery()
const loadError = computed(() => {
  const error = modelsQueryError.value ?? poolQueryError.value
  return error ? getErrorMessage(error, '加载模型池失败') : ''
})

/** 重试加载模型池。 */
async function retryLoad() {
  await Promise.all([
    refreshModels(),
    refreshPool(),
    refreshQueues()
  ])
}

const refreshSeconds = computed(() => {
  const value = settings.value.taskRefreshSeconds
  return Number.isInteger(value) && value >= 1 && value <= 60 ? value : 5
})

useIntervalFn(() => {
  void refreshQueues()
}, () => refreshSeconds.value * 1000)

const ROLE_META: Record<AgentIdentity, { queue: string, description: string }> = {
  planner: {
    queue: 'goal 队列',
    description: '规划者池领取 goal 队列中的工单，拆解为任务后放入 task 队列'
  },
  worker: {
    queue: 'task 队列',
    description: '执行者池领取 task 队列中的任务，产出草稿或提议后提交检查'
  },
  checker: {
    queue: 'approval 队列',
    description: '检查者池领取 approval 队列中的审批，通过后交给用户审批，不通过退回任务队列'
  }
}

const roleTabs = AGENT_IDENTITIES.map(role => ({
  role,
  label: IDENTITY_LABELS[role],
  queue: ROLE_META[role].queue
}))

const roleEntries = computed(() => modelPool.value.filter(entry => entry.role === activeRole.value))
const chatModels = computed(() => models.value.filter(model => !model.caps.includes('Embedding')))
const usedModels = computed(() => new Set(roleEntries.value.map(entry => entry.providerModel)))
const availableModelItems = computed(() => chatModels.value
  .filter(model => !usedModels.value.has(model.id))
  .map(model => ({
    label: `${model.name} · ${model.provider}`,
    value: model.id
  })))
const totalScale = computed(() => roleEntries.value.reduce((total, entry) => total + entry.scale, 0))

const runtime = computed(() => {
  const statusCounts = activeRole.value === 'planner'
    ? queueData.value.goals.statusCounts
    : activeRole.value === 'worker'
      ? queueData.value.tasks.statusCounts
      : queueData.value.checkerApprovals.statusCounts
  return {
    capacity: totalScale.value,
    running: statusCounts.running ?? 0,
    queued: statusCounts.queued ?? 0,
    blocked: statusCounts.blocked ?? 0
  }
})

const runtimeStats = computed(() => [
  {
    label: '运行中 / 槽位',
    value: queuesQueryError.value ? '—' : `${runtime.value.running} / ${runtime.value.capacity}`
  },
  {
    label: '排队中',
    value: queuesQueryError.value ? '—' : String(runtime.value.queued)
  },
  {
    label: '待人工',
    value: queuesQueryError.value ? '—' : String(runtime.value.blocked)
  }
])

const scaleItems = Array.from({ length: 16 }, (_, index) => ({
  label: `${index + 1} 个副本`,
  value: index + 1
}))

const poolSchema = z.object({
  providerModel: z.string().min(1, '请先选择对话模型'),
  scale: z.number().int().min(1).max(16)
})
type PoolSchema = z.output<typeof poolSchema>
const poolForm = reactive<Partial<PoolSchema>>({
  providerModel: '',
  scale: 1
})
const poolCreating = ref(false)
const poolUpdatingId = ref<string | null>(null)
const poolRemovingId = ref<string | null>(null)
const removeOpen = ref(false)
const removingTarget = ref<ModelPoolEntryVo | null>(null)

watch(activeRole, () => {
  poolForm.providerModel = ''
})

/** 添加模型池条目。 */
async function createPoolEntry(event: FormSubmitEvent<PoolSchema>) {
  poolCreating.value = true
  try {
    await $fetch('/api/model-pool', {
      method: 'POST',
      body: {
        role: activeRole.value,
        ...event.data
      }
    })
    void queryCache.invalidateQueries({ key: queryKeys.modelPool() })
    poolForm.providerModel = ''
    toast.add({
      title: `已添加到${IDENTITY_LABELS[activeRole.value]}模型池`,
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '添加模型池条目失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  } finally {
    poolCreating.value = false
  }
}

/** 更新模型池条目副本数。
 * @param entry - 模型池条目
 * @param scale - 副本数
 */
async function updatePoolScale(entry: ModelPoolEntryVo, scale: number) {
  if (scale === entry.scale) {
    return
  }
  poolUpdatingId.value = entry.id
  try {
    await $fetch(`/api/model-pool/${entry.id}`, {
      method: 'PATCH',
      body: { scale }
    })
    void queryCache.invalidateQueries({ key: queryKeys.modelPool() })
  } catch (error) {
    toast.add({
      title: '更新副本数失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  } finally {
    poolUpdatingId.value = null
  }
}

/** 打开移除模型池条目确认。
 * @param entry - 模型池条目
 */
function askRemovePoolEntry(entry: ModelPoolEntryVo) {
  removingTarget.value = entry
  removeOpen.value = true
}

/** 移除模型池条目。 */
async function removePoolEntry() {
  if (!removingTarget.value) {
    return
  }
  const entry = removingTarget.value
  poolRemovingId.value = entry.id
  try {
    await $fetch(`/api/model-pool/${entry.id}`, { method: 'DELETE' })
    void queryCache.invalidateQueries({ key: queryKeys.modelPool() })
    toast.add({
      title: `已移除「${entry.modelName}」`,
      color: 'success'
    })
    removeOpen.value = false
    removingTarget.value = null
  } catch (error) {
    toast.add({
      title: '移除模型池条目失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  } finally {
    poolRemovingId.value = null
  }
}
</script>

<template>
  <div class="page-stack">
    <section>
      <div class="section-head">
        <div>
          <h2 class="section-title">
            角色模型池
          </h2>
          <p class="pool-lead">
            按规划者、执行者、检查者三个池分别配置模型与副本数；同一池可以混用多个不同模型，副本数决定该模型可并行领取的槽位数（1–16）。
          </p>
        </div>
      </div>

      <div
        class="role-tabs"
        role="tablist"
        aria-label="角色"
      >
        <button
          v-for="tab in roleTabs"
          :key="tab.role"
          type="button"
          role="tab"
          class="role-tab"
          :class="{ 'role-tab--active': activeRole === tab.role }"
          :aria-selected="activeRole === tab.role"
          @click="activeRole = tab.role"
        >
          <span class="role-tab__label">{{ tab.label }}</span>
          <code class="role-tab__role">{{ tab.role }}</code>
          <span class="role-tab__queue">{{ tab.queue }}</span>
        </button>
      </div>

      <p class="role-description">
        {{ ROLE_META[activeRole].description }}。
      </p>

      <div
        v-if="!loadError"
        class="pool-runtime"
        aria-live="polite"
      >
        <div
          v-for="stat in runtimeStats"
          :key="stat.label"
          class="pool-runtime__item"
        >
          <span class="pool-runtime__label">{{ stat.label }}</span>
          <span class="pool-runtime__value">{{ stat.value }}</span>
        </div>
      </div>

      <p
        v-if="!loadError && !queuesQueryError && runtime.capacity === 0 && runtime.queued > 0"
        class="pool-warning"
      >
        当前池尚未配置模型，排队中的对象不会被领取。
      </p>

      <InlineError
        v-if="loadError"
        title="加载模型池失败"
        :message="loadError"
        class="pool-error"
        @retry="retryLoad"
      />

      <UForm
        v-if="!loadError"
        id="pool-form"
        :schema="poolSchema"
        :state="poolForm"
        class="pool-form"
        @submit="createPoolEntry"
      >
        <UFormField
          name="providerModel"
          label="对话模型"
          class="min-w-0"
        >
          <USelect
            v-model="poolForm.providerModel"
            :items="availableModelItems"
            :placeholder="availableModelItems.length ? '选择要加入该池的模型' : '没有可添加的对话模型'"
            class="w-full"
            :disabled="!availableModelItems.length || poolCreating"
          />
        </UFormField>
        <UFormField
          name="scale"
          label="副本数"
        >
          <USelect
            v-model="poolForm.scale"
            :items="scaleItems"
            class="w-full"
          />
        </UFormField>
        <UButton
          type="submit"
          form="pool-form"
          class="self-end"
          icon="i-lucide-plus"
          label="添加"
          :loading="poolCreating"
          :disabled="!availableModelItems.length || poolCreating"
        />
      </UForm>

      <div
        v-if="!loadError"
        class="pool-summary"
      >
        <span>{{ IDENTITY_LABELS[activeRole] }}</span>
        <span class="text-dimmed">{{ roleEntries.length }} 个模型 · 共 {{ totalScale }} 个副本</span>
      </div>

      <div
        v-if="!loadError"
        class="table-wrap"
      >
        <table class="pool-table">
          <thead>
            <tr>
              <th>模型</th>
              <th>Provider</th>
              <th>副本数</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in roleEntries"
              :key="entry.id"
            >
              <td>
                <p class="font-medium text-highlighted">
                  {{ entry.modelName }}
                </p>
                <code class="text-[11px] text-dimmed">{{ entry.providerModel }}</code>
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ entry.providerName }}
              </td>
              <td class="whitespace-nowrap">
                <USelect
                  :model-value="entry.scale"
                  :items="scaleItems"
                  size="xs"
                  class="w-28"
                  :loading="poolUpdatingId === entry.id"
                  :disabled="poolUpdatingId === entry.id"
                  @update:model-value="value => updatePoolScale(entry, Number(value))"
                />
              </td>
              <td class="whitespace-nowrap">
                <UButton
                  size="xs"
                  color="error"
                  variant="ghost"
                  icon="i-lucide-trash-2"
                  label="移除"
                  :loading="poolRemovingId === entry.id"
                  :aria-label="`移除 ${entry.modelName}`"
                  @click="askRemovePoolEntry(entry)"
                />
              </td>
            </tr>
            <tr v-if="!roleEntries.length">
              <td
                colspan="4"
                class="pool-table__empty"
              >
                {{ chatModels.length ? '该池尚未配置模型，请在上方选择模型并添加。' : '尚无对话模型，请先到 Provider 页面添加并同步模型目录。' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="!loadError && !chatModels.length"
        class="pool-hint"
      >
        <UButton
          color="neutral"
          variant="outline"
          size="xs"
          icon="i-lucide-plug"
          label="前往 Provider"
          to="/setting/provider"
        />
      </div>
    </section>

    <UModal
      v-model:open="removeOpen"
      title="移除模型池条目"
    >
      <template #body>
        <p
          v-if="removingTarget"
          class="text-sm leading-6 text-default"
        >
          从{{ IDENTITY_LABELS[removingTarget.role] }}池移除「{{ removingTarget.modelName }}」后，该条目不再领取新对象；正在处理的对象会继续完成。
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            :disabled="Boolean(poolRemovingId)"
            @click="removeOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            label="移除"
            :loading="Boolean(poolRemovingId)"
            @click="removePoolEntry"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.pool-lead {
  margin-top: 0.2rem;
  font-size: 0.78rem;
  line-height: 1.7;
  color: var(--ui-text-muted);
}

.role-tabs {
  display: flex;
  gap: 0.25rem;
  overflow-x: auto;
  border-bottom: 1px solid var(--ui-border);
}

.role-tab {
  display: flex;
  flex-shrink: 0;
  align-items: baseline;
  gap: 0.45rem;
  margin-bottom: -1px;
  padding: 0.6rem 0.75rem;
  border-bottom: 2px solid transparent;
  font-size: 0.875rem;
  color: var(--ui-text-muted);
  white-space: nowrap;
  transition:
    color 0.16s ease,
    border-color 0.16s ease;
}

.role-tab:hover {
  color: var(--ui-text-highlighted);
}

.role-tab--active {
  border-color: var(--ui-primary);
  color: var(--ui-primary);
}

.role-tab__label {
  font-weight: 500;
}

.role-tab--active .role-tab__role {
  color: var(--ui-primary);
}

.role-tab__role {
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.role-tab__queue {
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.role-description {
  margin: 0.75rem 0 0;
  font-size: 0.8rem;
  line-height: 1.7;
  color: var(--ui-text-muted);
}

.pool-runtime {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin-top: 0.75rem;
  padding: 0.65rem 0;
  border-top: 1px solid var(--ui-border-muted);
  border-bottom: 1px solid var(--ui-border-muted);
}

.pool-runtime__item {
  display: flex;
  align-items: baseline;
  gap: 0.45rem;
  font-size: 0.78rem;
}

.pool-runtime__label {
  color: var(--ui-text-dimmed);
}

.pool-runtime__value {
  font-weight: 600;
  color: var(--ui-text-highlighted);
  font-variant-numeric: tabular-nums;
}

.pool-warning {
  margin: 0.6rem 0 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--ui-warning);
}

.pool-error {
  margin-top: 0.75rem;
}

.pool-form {
  display: grid;
  gap: 0.75rem;
  margin-top: 1rem;
  padding: 1rem 0;
  border-top: 1px solid var(--ui-border-muted);
}

@media (min-width: 720px) {
  .pool-form {
    grid-template-columns: minmax(0, 1fr) 10rem auto;
    align-items: end;
  }
}

.pool-summary {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
  font-size: 0.8rem;
  color: var(--ui-text-highlighted);
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--ui-border);
  border-radius: 0.75rem;
}

.pool-table {
  width: 100%;
  min-width: 40rem;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.875rem;
}

.pool-table thead {
  border-bottom: 1px solid var(--ui-border);
  background-color: var(--ui-bg-muted);
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.pool-table th {
  padding: 0.65rem 1rem;
  font-weight: 500;
  white-space: nowrap;
}

.pool-table td {
  padding: 0.75rem 1rem;
  vertical-align: middle;
}

.pool-table tbody tr + tr {
  border-top: 1px solid var(--ui-border-muted);
}

.pool-table tbody tr {
  transition: background-color 0.16s ease;
}

.pool-table tbody tr:hover {
  background-color: var(--ui-bg-muted);
}

.pool-table__empty {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  font-size: 0.8rem;
  color: var(--ui-text-dimmed);
  text-align: center;
}

.pool-hint {
  margin-top: 0.75rem;
}
</style>
