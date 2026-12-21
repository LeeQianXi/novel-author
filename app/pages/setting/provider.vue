<!-- 管理模型供应方与模型目录。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { ModelInfo, Provider } from '~/types/studio'
import {
  useModelsQuery,
  useProvidersQuery
} from '~/composables/useStudioQueries'
import { queryKeys } from '~/utils/queryKeys'
import { PROVIDER_PROTOCOL_META, PROVIDER_STATUS_META } from '~/utils/studio'

useHead({ title: '工作台设置 · Provider' })

const toast = useToast()
const queryCache = useQueryCache()

const providersQuery = useProvidersQuery()
const modelsQuery = useModelsQuery()
await Promise.all([
  providersQuery.refresh(),
  modelsQuery.refresh()
])
const { data: providers } = providersQuery
const { data: models } = modelsQuery

const providerFormOpen = ref(false)
const editingProvider = ref<Provider | null>(null)
const testingProviderId = ref<string | null>(null)
const syncingProviderId = ref<string | null>(null)
const removeProviderOpen = ref(false)
const removingProvider = ref<Provider | null>(null)
const removingProviderBusy = ref(false)
const modelTestOpen = ref(false)
const modelTestProviderId = ref<string | null>(null)
const modelTestModelId = ref<string | undefined>()

const modelTestProvider = computed(() => (
  providers.value.find(provider => provider.id === modelTestProviderId.value) ?? null
))
const modelTestModels = computed(() => models.value.filter(model => (
  model.providerId === modelTestProviderId.value && !model.caps.includes('Embedding')
)))

/** 打开模型测试弹窗。
 * @param model - 模型
 */
function openModelTest(model: ModelInfo) {
  if (model.caps.includes('Embedding')) {
    return
  }
  modelTestProviderId.value = model.providerId
  modelTestModelId.value = model.id
  modelTestOpen.value = true
}

/** 打开新建供应方。 */
function openCreateProvider() {
  editingProvider.value = null
  providerFormOpen.value = true
}

/** 打开编辑供应方。
 * @param provider - 供应方
 */
function openEditProvider(provider: Provider) {
  editingProvider.value = provider
  providerFormOpen.value = true
}

/** 打开移除供应方确认。
 * @param provider - 供应方
 */
function openRemoveProvider(provider: Provider) {
  removingProvider.value = provider
  removeProviderOpen.value = true
}

/** 供应方检查结果的数据结构。 */
interface ProviderCheckResult {
  /** 是否成功。 */
  ok: boolean
  /** 消息。 */
  message?: string
  /** 耗时（毫秒）。 */
  latencyMs?: number
  /** 模型数量。 */
  modelCount?: number
}

/** 测试供应方连接。
 * @param provider - 供应方
 */
async function testProvider(provider: Provider) {
  testingProviderId.value = provider.id
  try {
    const result = await $fetch<ProviderCheckResult>(`/api/providers/${provider.id}/test`, {
      method: 'POST'
    })
    if (result.ok) {
      const details = [
        result.modelCount !== undefined ? `${result.modelCount} 个模型` : '',
        result.latencyMs !== undefined ? `${result.latencyMs}ms` : ''
      ].filter(Boolean).join(' · ')
      toast.add({
        title: `${provider.name} 连接成功`,
        description: details || undefined,
        color: 'success'
      })
    } else {
      toast.add({
        title: `${provider.name} 连接失败`,
        description: result.message,
        color: 'error'
      })
    }
    await queryCache.invalidateQueries({ key: queryKeys.providers() })
  } catch (error) {
    toast.add({
      title: '连接测试失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    testingProviderId.value = null
  }
}

/** 同步供应方模型目录。
 * @param provider - 供应方
 */
async function syncProvider(provider: Provider) {
  syncingProviderId.value = provider.id
  try {
    const result = await $fetch<ProviderCheckResult>(`/api/providers/${provider.id}/sync`, {
      method: 'POST'
    })
    if (result.ok) {
      toast.add({
        title: `${provider.name} 同步完成`,
        description: result.modelCount !== undefined ? `共 ${result.modelCount} 个模型` : undefined,
        color: 'success'
      })
    } else {
      toast.add({
        title: `${provider.name} 同步失败`,
        description: result.message,
        color: 'error'
      })
    }
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.providers() }),
      queryCache.invalidateQueries({ key: queryKeys.models() }),
      queryCache.invalidateQueries({ key: queryKeys.modelPool() }),
      queryCache.invalidateQueries({ key: queryKeys.settings() })
    ])
  } catch (error) {
    toast.add({
      title: '同步模型失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    syncingProviderId.value = null
  }
}

/** 移除供应方。 */
async function removeProvider() {
  if (!removingProvider.value) {
    return
  }
  removingProviderBusy.value = true
  try {
    await $fetch(`/api/providers/${removingProvider.value.id}`, { method: 'DELETE' })
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.providers() }),
      queryCache.invalidateQueries({ key: queryKeys.models() }),
      queryCache.invalidateQueries({ key: queryKeys.modelPool() }),
      queryCache.invalidateQueries({ key: queryKeys.settings() })
    ])
    toast.add({
      title: `已移除 Provider「${removingProvider.value.name}」`,
      color: 'success'
    })
    removeProviderOpen.value = false
    providerFormOpen.value = false
  } catch (error) {
    toast.add({
      title: '移除 Provider 失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    removingProviderBusy.value = false
  }
}
</script>

<template>
  <div class="page-stack">
    <section>
      <div class="section-head">
        <div>
          <h2 class="section-title">
            Provider
          </h2>
          <p class="provider-lead">
            管理模型供应方与密钥；保存后可在模型池和向量化配置中选择其模型。
          </p>
        </div>
        <div class="flex items-center gap-3">
          <span class="section-count">{{ providers.length }} 个来源</span>
          <UButton
            icon="i-lucide-plus"
            label="添加 Provider"
            @click="openCreateProvider"
          />
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table provider-table">
          <thead>
            <tr>
              <th>名称</th>
              <th>Base URL</th>
              <th>密钥</th>
              <th>模型</th>
              <th>状态</th>
              <th>最近同步</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="provider in providers"
              :key="provider.id"
            >
              <td>
                <div class="provider-name">
                  <UIcon
                    :name="PROVIDER_PROTOCOL_META[provider.protocol].icon"
                    class="size-4 shrink-0 text-muted"
                  />
                  <div class="min-w-0">
                    <p class="font-medium text-highlighted">
                      {{ provider.name }}
                    </p>
                    <p class="text-[11px] text-dimmed">
                      {{ PROVIDER_PROTOCOL_META[provider.protocol].label }}
                    </p>
                  </div>
                </div>
              </td>
              <td>
                <code class="provider-url">{{ provider.baseUrl }}</code>
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ provider.keyHint }}
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ provider.modelCount }} 个
              </td>
              <td class="whitespace-nowrap">
                <UBadge
                  :color="PROVIDER_STATUS_META[provider.status].color"
                  variant="subtle"
                  size="xs"
                >
                  {{ PROVIDER_STATUS_META[provider.status].label }}
                </UBadge>
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ provider.lastSync }}
              </td>
              <td>
                <div class="row-actions">
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-activity"
                    label="测试"
                    :loading="testingProviderId === provider.id"
                    :disabled="syncingProviderId === provider.id"
                    :aria-label="`测试 ${provider.name} 连接`"
                    @click="testProvider(provider)"
                  />
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-refresh-cw"
                    label="同步"
                    :loading="syncingProviderId === provider.id"
                    :disabled="testingProviderId === provider.id"
                    :aria-label="`同步 ${provider.name} 模型`"
                    @click="syncProvider(provider)"
                  />
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-pencil"
                    label="编辑"
                    :aria-label="`编辑 Provider ${provider.name}`"
                    @click="openEditProvider(provider)"
                  />
                  <UButton
                    size="xs"
                    color="error"
                    variant="ghost"
                    icon="i-lucide-trash-2"
                    label="移除"
                    :aria-label="`移除 Provider ${provider.name}`"
                    @click="openRemoveProvider(provider)"
                  />
                </div>
              </td>
            </tr>
            <tr v-if="!providers.length">
              <td
                colspan="7"
                class="data-table__empty"
              >
                暂无 Provider，点击右上角「添加 Provider」开始配置。
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <div class="section-head">
        <div>
          <h2 class="section-title">
            模型目录
          </h2>
          <p class="provider-lead">
            来自各 Provider 已同步的模型；模型池与向量化配置均从此目录选择。
          </p>
        </div>
        <span class="section-count">{{ models.length }} 个模型</span>
      </div>

      <div class="table-wrap">
        <table class="data-table model-table">
          <thead>
            <tr>
              <th>模型</th>
              <th>Provider</th>
              <th>上下文窗口</th>
              <th>最大输出</th>
              <th>能力</th>
              <th>价格 / 来源</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="model in models"
              :key="model.id"
            >
              <td>
                <p class="font-medium text-highlighted">
                  {{ model.name }}
                </p>
                <code class="text-[11px] text-dimmed">{{ model.id }}</code>
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ model.provider }}
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ model.contextWindow }}
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ model.maxOutput }}
              </td>
              <td>
                <div
                  v-if="model.caps.length"
                  class="flex flex-wrap gap-1"
                >
                  <UBadge
                    v-for="cap in model.caps"
                    :key="cap"
                    color="neutral"
                    variant="subtle"
                    size="xs"
                  >
                    {{ cap }}
                  </UBadge>
                </div>
                <span
                  v-else
                  class="text-xs text-dimmed"
                >
                  —
                </span>
              </td>
              <td class="whitespace-nowrap text-xs text-muted">
                {{ model.price }}
              </td>
              <td class="whitespace-nowrap">
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  icon="i-lucide-play"
                  label="测试"
                  :disabled="model.caps.includes('Embedding')"
                  :title="model.caps.includes('Embedding') ? 'Embedding 模型暂不支持文本测试' : undefined"
                  :aria-label="`测试模型 ${model.name}`"
                  @click="openModelTest(model)"
                />
              </td>
            </tr>
            <tr v-if="!models.length">
              <td
                colspan="7"
                class="data-table__empty"
              >
                暂无模型，请先添加 Provider 并同步模型目录。
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ProviderFormSlideover
      v-model:open="providerFormOpen"
      :provider="editingProvider"
      @remove="openRemoveProvider"
    />

    <ModelTestModal
      v-model:open="modelTestOpen"
      :provider="modelTestProvider"
      :models="modelTestModels"
      :model-id="modelTestModelId"
    />

    <UModal
      v-model:open="removeProviderOpen"
      title="移除 Provider"
    >
      <template #body>
        <p
          v-if="removingProvider"
          class="text-sm leading-6 text-default"
        >
          移除「{{ removingProvider.name }}」后，其密钥和已同步模型目录会一起删除；被向量化配置或模型池引用的 Provider 不能移除。
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            :disabled="removingProviderBusy"
            @click="removeProviderOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            label="移除 Provider"
            :loading="removingProviderBusy"
            @click="removeProvider"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.provider-lead {
  margin-top: 0.2rem;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--ui-text-muted);
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--ui-border);
  border-radius: 0.75rem;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.875rem;
}

.provider-table {
  min-width: 60rem;
}

.model-table {
  min-width: 52rem;
}

.data-table thead {
  border-bottom: 1px solid var(--ui-border);
  background-color: var(--ui-bg-muted);
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.data-table th {
  padding: 0.65rem 1rem;
  font-weight: 500;
  white-space: nowrap;
}

.data-table td {
  padding: 0.75rem 1rem;
  vertical-align: middle;
}

.data-table tbody tr + tr {
  border-top: 1px solid var(--ui-border-muted);
}

.data-table tbody tr {
  transition: background-color 0.16s ease;
}

.data-table tbody tr:hover {
  background-color: var(--ui-bg-muted);
}

.data-table__empty {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  font-size: 0.8rem;
  color: var(--ui-text-dimmed);
  text-align: center;
}

.provider-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.provider-url {
  display: block;
  max-width: 16rem;
  overflow: hidden;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 0.125rem;
  white-space: nowrap;
}
</style>
