<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import {
  useModelsQuery,
  useNovelsQuery,
  useProvidersQuery,
  useRoleBindingsQuery
} from '~/composables/useStudioQueries'
import { queryKeys } from '~/utils/queryKeys'
import { PROVIDER_STATUS_META } from '~/utils/studio'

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
const modelItems = computed(() => models.value.map(model => ({
  label: model.name,
  value: model.id
})))
const bindings = computed(() => roleBindings.value.filter(binding => binding.projectId === selectedProjectId.value))
const selectedProject = computed(() => novels.value.find(project => project.id === selectedProjectId.value))

const providerIcon: Record<string, string> = {
  openai: 'i-lucide-cloud',
  anthropic: 'i-lucide-sparkles',
  ollama: 'i-lucide-server',
  openrouter: 'i-lucide-network'
}

function placeholder(title: string) {
  toast.add({ title, color: 'info' })
}

async function updateBinding(id: string, patch: { primary?: string, backup?: string }) {
  await $fetch(`/api/role-bindings/${id}`, {
    method: 'PATCH',
    body: patch
  })
  await queryCache.invalidateQueries({ key: queryKeys.roleBindings() })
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
            @click="placeholder('添加 Provider 尚未接入')"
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

          <div class="grid gap-4 sm:grid-cols-2">
            <article
              v-for="provider in providers"
              :key="provider.id"
              class="rounded-2xl border border-default p-4"
            >
              <div class="flex items-start gap-3">
                <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-elevated text-muted">
                  <UIcon
                    :name="providerIcon[provider.id] ?? 'i-lucide-cloud'"
                    class="size-5"
                  />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <h3 class="truncate text-sm font-semibold text-highlighted">
                      {{ provider.name }}
                    </h3>
                    <UBadge
                      :color="PROVIDER_STATUS_META[provider.status].color"
                      variant="subtle"
                      size="xs"
                    >
                      {{ PROVIDER_STATUS_META[provider.status].label }}
                    </UBadge>
                  </div>
                  <code class="mt-1 block truncate text-[11px] text-dimmed">{{ provider.baseUrl }}</code>
                </div>
              </div>

              <dl class="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt class="text-dimmed">
                    密钥
                  </dt>
                  <dd class="mt-0.5 truncate text-default">
                    {{ provider.keyHint }}
                  </dd>
                </div>
                <div>
                  <dt class="text-dimmed">
                    模型
                  </dt>
                  <dd class="mt-0.5 text-default">
                    {{ provider.modelCount }} 个
                  </dd>
                </div>
                <div>
                  <dt class="text-dimmed">
                    最近同步
                  </dt>
                  <dd class="mt-0.5 text-default">
                    {{ provider.lastSync }}
                  </dd>
                </div>
              </dl>

              <div class="mt-4 flex gap-2">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-refresh-cw"
                  label="同步模型"
                  class="flex-1"
                  @click="placeholder('同步模型尚未接入')"
                />
                <UButton
                  size="sm"
                  color="neutral"
                  variant="ghost"
                  icon="i-lucide-activity"
                  label="测试"
                  @click="placeholder('连接测试尚未接入')"
                />
              </div>
            </article>
          </div>
        </section>

        <section class="mt-8">
          <div class="mb-3">
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              模型目录
            </h2>
          </div>

          <div class="overflow-x-auto rounded-2xl border border-default">
            <table class="w-full min-w-[760px] text-left text-sm">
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
                    <div class="flex flex-wrap gap-1">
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
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-xs text-muted">
                    {{ model.price }}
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

          <div
            v-if="bindings.length"
            class="grid gap-4 md:grid-cols-2"
          >
            <article
              v-for="binding in bindings"
              :key="binding.id"
              class="rounded-2xl border border-default p-4"
            >
              <div class="flex items-center gap-2">
                <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <UIcon
                    name="i-lucide-bot"
                    class="size-4"
                  />
                </span>
                <h3 class="text-sm font-semibold text-highlighted">
                  {{ binding.role }}
                </h3>
                <UBadge
                  color="neutral"
                  variant="subtle"
                  size="xs"
                  class="ml-auto"
                >
                  {{ binding.permission }}
                </UBadge>
              </div>

              <p class="mt-2 text-xs leading-5 text-muted">
                {{ binding.output }}
              </p>

              <div class="mt-4 grid grid-cols-2 gap-3">
                <UFormField label="主模型">
                  <USelect
                    :model-value="binding.primary"
                    :items="modelItems"
                    class="w-full"
                    @update:model-value="value => updateBinding(binding.id, { primary: String(value) })"
                  />
                </UFormField>
                <UFormField label="备用模型">
                  <USelect
                    :model-value="binding.backup"
                    :items="modelItems"
                    class="w-full"
                    @update:model-value="value => updateBinding(binding.id, { backup: String(value) })"
                  />
                </UFormField>
              </div>
            </article>
          </div>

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
  </UPage>
</template>
