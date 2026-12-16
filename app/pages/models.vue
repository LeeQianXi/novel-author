<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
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
const modelItems = computed(() => models.value.map(model => ({
  label: model.name,
  value: model.id
})))
const bindings = computed(() => roleBindings.value.filter(binding => binding.projectId === selectedProjectId.value))
const selectedProject = computed(() => novels.value.find(project => project.id === selectedProjectId.value))

function placeholder(title: string) {
  toast.add({ title, color: 'info' })
}

const { mutateAsync: updateBindingMutation } = useMutation({
  mutation: (input: { id: string, patch: { primary?: string, backup?: string } }) => $fetch(`/api/role-bindings/${input.id}`, {
    method: 'PATCH',
    body: input.patch
  }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.roleBindings() })
})

async function updateBinding(id: string, patch: { primary?: string, backup?: string }) {
  await updateBindingMutation({ id, patch })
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

          <UPageGrid>
            <ProviderCard
              v-for="provider in providers"
              :key="provider.id"
              :provider="provider"
              @sync="placeholder('同步模型尚未接入')"
              @test="placeholder('连接测试尚未接入')"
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

          <UPageGrid v-if="bindings.length">
            <RoleBindingCard
              v-for="binding in bindings"
              :key="binding.id"
              :binding="binding"
              :model-items="modelItems"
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
  </UPage>
</template>
