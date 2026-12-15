<script setup lang="ts">
import {
  useNovelLevelsQuery,
  useNovelNodesQuery,
  useNovelNodeTypesQuery,
  useNovelQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { NODE_FIELD_TYPE_OPTIONS } from '~/utils/studio'

const route = useRoute()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const typeSlug = computed(() => String(route.params.nodeType))
const novelQuery = useNovelQuery(projectId)
const nodeTypesQuery = useNovelNodeTypesQuery(projectId)
const nodesQuery = useNovelNodesQuery(projectId)
const levelsQuery = useNovelLevelsQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  nodeTypesQuery.refresh(),
  nodesQuery.refresh(),
  levelsQuery.refresh()
])
const { data: nodeTypes } = nodeTypesQuery
const { data: nodes } = nodesQuery
const { data: levels } = levelsQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)
const nodeType = computed(() => nodeTypes.value.find(type => type.type === typeSlug.value))
const nodeCount = computed(() => nodeType.value
  ? nodes.value.filter(node => node.nodeTypeId === nodeType.value?.id).length
  : 0
)

const fieldTypeLabels = Object.fromEntries(
  NODE_FIELD_TYPE_OPTIONS.map(option => [option.value, option.label])
)

useHead({
  title: () => project.value && nodeType.value
    ? `${project.value.title} · ${nodeType.value.name}`
    : '节点'
})
</script>

<template>
  <UDashboardPanel
    v-if="nodeType"
    id="node-type-panel"
  >
    <template #header>
      <UDashboardNavbar :title="nodeType.name">
        <template #title>
          <span class="flex items-center gap-2">
            <UIcon
              :name="nodeType.icon"
              class="size-5"
            />
            <span>{{ nodeType.name }}</span>
          </span>
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <p class="text-xs text-dimmed">
        {{ nodeType.type }} · {{ nodeCount }} 个节点
      </p>
      <p
        v-if="nodeType.description"
        class="max-w-2xl text-sm leading-6 text-muted"
      >
        {{ nodeType.description }}
      </p>
      <div class="space-y-6">
        <section
          v-if="nodeType.fields.length"
          class="rounded-2xl border border-default p-4"
        >
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold text-highlighted">
              字段定义
            </h2>
          </div>
          <div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <div
              v-for="field in nodeType.fields"
              :key="field.key"
              class="rounded-lg bg-elevated/60 px-3 py-2"
            >
              <div class="flex items-center gap-2">
                <span class="truncate text-sm font-medium text-highlighted">{{ field.label }}</span>
                <code class="text-[10px] text-dimmed">{{ field.key }}</code>
                <UBadge
                  v-if="field.required"
                  color="warning"
                  variant="subtle"
                  size="xs"
                  class="ml-auto shrink-0"
                >
                  必填
                </UBadge>
              </div>
              <p class="mt-1 truncate text-[11px] text-dimmed">
                {{ fieldTypeLabels[field.type] ?? field.type }}<template v-if="field.options?.length">
                  · {{ field.options.join(' / ') }}
                </template>
              </p>
            </div>
          </div>
        </section>
        <NodeCollection
          :project-id="projectId"
          :type-id="nodeType.id"
          :nodes="nodes"
          :node-types="nodeTypes"
          :levels="levels"
        />
      </div>
    </template>
  </UDashboardPanel>

  <UEmpty
    v-else
    class="min-h-[60vh]"
    icon="i-lucide-shapes"
    title="找不到这个节点类型"
    variant="naked"
    size="xl"
    :actions="[{ label: '返回节点', icon: 'i-lucide-arrow-left', to: `/projects/${projectId}/nodes` }]"
  />
</template>
