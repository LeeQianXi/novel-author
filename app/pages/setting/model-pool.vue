<!-- 按角色配置全局模型池的模型与副本数。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { AgentIdentity, ModelPoolEntry } from '~/types/studio'
import { AGENT_IDENTITIES } from '~/types/enums'
import {
  useModelPoolQuery,
  useModelsQuery
} from '~/composables/useStudioQueries'
import { queryKeys } from '~/utils/queryKeys'
import { IDENTITY_LABELS } from '~/utils/studio'

useHead({ title: '工作台设置 · 模型池' })

const toast = useToast()
const queryCache = useQueryCache()

const activeRole = ref<AgentIdentity>('planner')

const modelsQuery = useModelsQuery()
const poolQuery = useModelPoolQuery(activeRole)
await Promise.all([
  modelsQuery.refresh(),
  poolQuery.refresh()
])
const { data: models } = modelsQuery
const { data: modelPool } = poolQuery

const ROLE_META: Record<AgentIdentity, { queue: string, description: string }> = {
  planner: {
    queue: 'goal 队列',
    description: '规划者领取 goal 队列中的工单，拆解为任务后放入 task 队列'
  },
  worker: {
    queue: 'task 队列',
    description: '执行者领取 task 队列中的任务，产出草稿或提议后提交检查'
  },
  checker: {
    queue: 'approval 队列',
    description: '检查者领取 approval 队列中的审批，通过后交给用户审批，不通过退回任务队列'
  }
}

const roleTabs = AGENT_IDENTITIES.map(role => ({
  role,
  label: IDENTITY_LABELS[role],
  queue: ROLE_META[role].queue
}))

const chatModels = computed(() => models.value.filter(model => !model.caps.includes('Embedding')))
const usedModels = computed(() => new Set(modelPool.value.map(entry => entry.providerModel)))
const availableModelItems = computed(() => chatModels.value
  .filter(model => !usedModels.value.has(model.id))
  .map(model => ({
    label: `${model.name} · ${model.provider}`,
    value: model.id
  })))
const totalScale = computed(() => modelPool.value.reduce((total, entry) => total + entry.scale, 0))

const scaleItems = Array.from({ length: 16 }, (_, index) => ({
  label: `${index + 1} 个副本`,
  value: index + 1
}))

const poolModel = ref('')
const poolScale = ref(1)
const poolCreating = ref(false)
const poolUpdatingId = ref<string | null>(null)
const poolRemovingId = ref<string | null>(null)

watch(activeRole, () => {
  poolModel.value = ''
})

/** 添加模型池条目。 */
async function createPoolEntry() {
  if (!poolModel.value) {
    toast.add({
      title: '请先选择对话模型',
      color: 'warning'
    })
    return
  }
  poolCreating.value = true
  try {
    await $fetch('/api/model-pool', {
      method: 'POST',
      body: {
        role: activeRole.value,
        providerModel: poolModel.value,
        scale: poolScale.value
      }
    })
    await queryCache.invalidateQueries({ key: queryKeys.modelPool() })
    poolModel.value = ''
    toast.add({
      title: `已添加到${IDENTITY_LABELS[activeRole.value]}模型池`,
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '添加模型池条目失败',
      description: error instanceof Error ? error.message : '请稍后重试',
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
async function updatePoolScale(entry: ModelPoolEntry, scale: number) {
  if (scale === entry.scale) {
    return
  }
  poolUpdatingId.value = entry.id
  try {
    await $fetch(`/api/model-pool/${entry.id}`, {
      method: 'PATCH',
      body: { scale }
    })
    await queryCache.invalidateQueries({ key: queryKeys.modelPool() })
  } catch (error) {
    toast.add({
      title: '更新副本数失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    poolUpdatingId.value = null
  }
}

/** 移除模型池条目。
 * @param entry - 模型池条目
 */
async function removePoolEntry(entry: ModelPoolEntry) {
  poolRemovingId.value = entry.id
  try {
    await $fetch(`/api/model-pool/${entry.id}`, { method: 'DELETE' })
    await queryCache.invalidateQueries({ key: queryKeys.modelPool() })
    toast.add({
      title: `已移除「${entry.modelName}」`,
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '移除模型池条目失败',
      description: error instanceof Error ? error.message : '请稍后重试',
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
            按规划者、执行者、检查者分别配置模型与副本数；同一角色可以混用多个不同模型，副本数决定该模型可并行领取的槽位数（1–16）。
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

      <div class="pool-form">
        <UFormField
          label="对话模型"
          class="min-w-0"
        >
          <USelect
            v-model="poolModel"
            :items="availableModelItems"
            :placeholder="availableModelItems.length ? '选择要加入该角色的模型' : '没有可添加的对话模型'"
            class="w-full"
            :disabled="!availableModelItems.length || poolCreating"
          />
        </UFormField>
        <UFormField label="副本数">
          <USelect
            :model-value="poolScale"
            :items="scaleItems"
            class="w-full"
            @update:model-value="value => poolScale = Number(value)"
          />
        </UFormField>
        <UButton
          class="self-end"
          icon="i-lucide-plus"
          label="添加"
          :loading="poolCreating"
          :disabled="!availableModelItems.length || poolCreating"
          @click="createPoolEntry"
        />
      </div>

      <div class="pool-summary">
        <span>{{ IDENTITY_LABELS[activeRole] }}</span>
        <span class="text-dimmed">{{ modelPool.length }} 个模型 · 共 {{ totalScale }} 个副本</span>
      </div>

      <div class="table-wrap">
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
              v-for="entry in modelPool"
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
                  @click="removePoolEntry(entry)"
                />
              </td>
            </tr>
            <tr v-if="!modelPool.length">
              <td
                colspan="4"
                class="pool-table__empty"
              >
                {{ chatModels.length ? '该角色尚未配置模型，请在上方选择模型并添加。' : '尚无对话模型，请先到 Provider 页面添加并同步模型目录。' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="!chatModels.length"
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
