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
const novelQuery = useNovelQuery(projectId)
const nodesQuery = useNovelNodesQuery(projectId)
const nodeTypesQuery = useNovelNodeTypesQuery(projectId)
const levelsQuery = useNovelLevelsQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  nodesQuery.refresh(),
  nodeTypesQuery.refresh(),
  levelsQuery.refresh()
])
const { data: nodes } = nodesQuery
const { data: nodeTypes } = nodeTypesQuery
const { data: levels } = levelsQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

useHead({ title: () => project.value ? `${project.value.title} · 节点` : '节点' })
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="nodes-panel"
  >
    <template #header>
      <UDashboardNavbar title="节点" />
    </template>
    <template #body>
      <NodeCollection
        :project-id="projectId"
        :nodes="nodes"
        :node-types="nodeTypes"
        :levels="levels"
      />
    </template>
  </UDashboardPanel>
</template>
