<script setup lang="ts">
import {
  useNovelLevelsQuery,
  useNovelNodesQuery,
  useNovelNodeTypesQuery,
  useNovelQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'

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
      <p
        v-if="nodeType.description"
        class="max-w-2xl text-sm leading-6 text-muted"
      >
        {{ nodeType.description }}
      </p>
      <NodeCollection
        :project-id="projectId"
        :type-id="nodeType.id"
        :nodes="nodes"
        :node-types="nodeTypes"
        :levels="levels"
      />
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
