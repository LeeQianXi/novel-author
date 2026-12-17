<!-- 管理模型供应方和角色模型配置。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { ModelInfo, Provider } from '~/types/studio'
import { EMBEDDING_ROLE } from '~/types/enums'
import {
  useModelsQuery,
  useNovelsQuery,
  useProvidersQuery,
  useRoleBindingsQuery
} from '~/composables/useStudioQueries'
import { queryKeys } from '~/utils/queryKeys'

useHead({ title: '模型与角色' })

const toast = useToast()
const queryCache = useQueryCache()

const novelsQuery = useNovelsQuery()
const providersQuery = useProvidersQuery()
const modelsQuery = useModelsQuery()
const roleBindingsQuery = useRoleBindingsQuery()
await Promise.all([
  novelsQuery.refresh(),
  providersQuery.refresh(),
  modelsQuery.refresh(),
  roleBindingsQuery.refresh()
])
const { data: novels } = novelsQuery
const { data: providers } = providersQuery
const { data: models } = modelsQuery
const { data: roleBindings } = roleBindingsQuery

const selectedProjectId = ref(novels.value[0]?.id ?? '')
const projectItems = computed(() => novels.value.map(project => ({
  label: project.title,
  value: project.id
})))
const chatModelItems = computed(() => models.value.filter(model => !model.caps.includes('Embedding')).map(model => ({
  label: model.name,
  value: model.id
})))
const embeddingModelItems = computed(() => models.value
  .filter(model => model.caps.includes('Embedding'))
  .map(model => ({
    label: model.name,
    value: model.id
  })))
/** 处理绑定 模型 条目列表。
 * @param binding - 绑定
 */
function bindingModelItems(binding: { role: string }) {
  return binding.role === EMBEDDING_ROLE ? embeddingModelItems.value : chatModelItems.value
}
const bindings = computed(() => roleBindings.value.filter(binding => binding.projectId === selectedProjectId.value))
const selectedProject = computed(() => novels.value.find(project => project.id === selectedProjectId.value))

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

/** 打开模型 Test。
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

const { mutateAsync: updateBindingMutation } = useMutation({
  mutation: (input: { id: string, patch: { primary?: string, backup?: string } }) => $fetch(`/api/role-bindings/${input.id}`, {
    method: 'PATCH',
    body: input.patch
  }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.roleBindings() })
})

/** 更新绑定。
 * @param id - ID
 * @param patch - 更新内容
 */
async function updateBinding(id: string, patch: { primary?: string, backup?: string }) {
  await updateBindingMutation({ id, patch })
}

/** 打开create 供应方。 */
function openCreateProvider() {
  editingProvider.value = null
  providerFormOpen.value = true
}

/** 打开edit 供应方。
 * @param provider - 供应方
 */
function openEditProvider(provider: Provider) {
  editingProvider.value = provider
  providerFormOpen.value = true
}

/** 打开remove 供应方。
 * @param provider - 供应方
 */
function openRemoveProvider(provider: Provider) {
  removingProvider.value = provider
  removeProviderOpen.value = true
}

/** 供应方 Check 结果的数据结构。 */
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

/** 处理test 供应方。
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

/** 同步供应方。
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
      queryCache.invalidateQueries({ key: queryKeys.models() })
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
      queryCache.invalidateQueries({ key: queryKeys.models() })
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
  <UPage>
    <UContainer>
      <UPageHeader
        title="模型与角色"
      >
        <template #links>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-arrow-left"
            label="返回工作台"
            to="/"
          />
          <UButton
            icon="i-lucide-plus"
            label="添加 Provider"
            @click="openCreateProvider"
          />
        </template>
      </UPageHeader>
    </UContainer>
    <UPageBody>
      <UContainer>
        <section>
          <div class="mb-3 flex items-end justify-between gap-3">
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              Providers
            </h2>
            <span class="text-xs text-dimmed">{{ providers.length }} 个来源</span>
          </div>

          <UPageGrid>
            <ProviderCard
              v-for="provider in providers"
              :key="provider.id"
              :provider="provider"
              :testing="testingProviderId === provider.id"
              :syncing="syncingProviderId === provider.id"
              @edit="openEditProvider(provider)"
              @sync="syncProvider(provider)"
              @test="testProvider(provider)"
            />
          </UPageGrid>
        </section>

        <section class="mt-8">
          <div class="mb-3">
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              模型目录
            </h2>
          </div>

          <div class="overflow-x-auto rounded-2xl border border-default">
            <table class="w-full min-w-[840px] text-left text-sm">
              <thead class="border-b border-default bg-elevated/40 text-xs text-dimmed">
                <tr>
                  <th class="px-4 py-3 font-medium">
                    模型
                  </th>
                  <th class="px-4 py-3 font-medium">
                    Provider
                  </th>
                  <th class="px-4 py-3 font-medium">
                    上下文窗口
                  </th>
                  <th class="px-4 py-3 font-medium">
                    最大输出
                  </th>
                  <th class="px-4 py-3 font-medium">
                    能力
                  </th>
                  <th class="px-4 py-3 font-medium">
                    价格 / 来源
                  </th>
                  <th class="px-4 py-3 font-medium">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default">
                <tr
                  v-for="model in models"
                  :key="model.id"
                  class="transition hover:bg-elevated/40"
                >
                  <td class="px-4 py-3">
                    <p class="font-medium text-highlighted">
                      {{ model.name }}
                    </p>
                    <code class="text-[11px] text-dimmed">{{ model.id }}</code>
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                    {{ model.provider }}
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                    {{ model.contextWindow }}
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                    {{ model.maxOutput }}
                  </td>
                  <td class="px-4 py-3">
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
                  <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                    {{ model.price }}
                  </td>
                  <td class="whitespace-nowrap px-4 py-3">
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
              </tbody>
            </table>
          </div>
        </section>

        <section class="mt-8">
          <div class="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              角色绑定
            </h2>
            <UFormField
              label="项目"
              class="w-full sm:w-48"
            >
              <USelect
                v-model="selectedProjectId"
                :items="projectItems"
                class="w-full"
              />
            </UFormField>
          </div>

          <UPageGrid v-if="bindings.length">
            <RoleBindingCard
              v-for="binding in bindings"
              :key="binding.id"
              :binding="binding"
              :model-items="bindingModelItems(binding)"
              @patch="patch => updateBinding(binding.id, patch)"
            />
          </UPageGrid>

          <UEmpty
            v-else
            :icon="selectedProject ? 'i-lucide-bot' : 'i-lucide-book-open'"
            :title="selectedProject ? '暂无角色绑定' : '暂无项目'"
            variant="naked"
            size="sm"
          />
        </section>
      </UContainer>
    </UPageBody>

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
          移除「{{ removingProvider.name }}」后，其密钥和已同步模型目录会一起删除；被角色绑定的 Provider 不能移除。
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
  </UPage>
</template>
