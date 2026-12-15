<script setup lang="ts">
import type { NodeType } from '~/types/studio'
import {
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
await Promise.all([
  novelQuery.refresh(),
  nodesQuery.refresh(),
  nodeTypesQuery.refresh()
])
const { data: nodes } = nodesQuery
const { data: nodeTypes } = nodeTypesQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

const typeModalOpen = ref(false)
const editingType = ref<NodeType | null>(null)

function openCreateType() {
  editingType.value = null
  typeModalOpen.value = true
}

function openEditType(type: NodeType) {
  editingType.value = type
  typeModalOpen.value = true
}

function nodeCount(typeId: string) {
  return nodes.value.filter(node => node.nodeTypeId === typeId).length
}

useHead({ title: () => project.value ? `${project.value.title} · 节点类型` : '节点类型' })
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="node-types-panel"
  >
    <template #header>
      <UDashboardNavbar title="节点类型">
        <template #right>
          <UButton
            icon="i-lucide-plus"
            label="新建类型"
            @click="openCreateType"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <UPageGrid v-if="nodeTypes.length">
        <NodeTypeCard
          v-for="type in nodeTypes"
          :key="type.id"
          :type="type"
          :node-count="nodeCount(type.id)"
          @edit="openEditType"
        />
      </UPageGrid>

      <UEmpty
        v-else
        icon="i-lucide-shapes"
        title="暂无节点类型"
        variant="naked"
      >
        <template #actions>
          <UButton
            icon="i-lucide-plus"
            label="新建类型"
            @click="openCreateType"
          />
        </template>
      </UEmpty>

      <NodeTypeFormSlideover
        v-model:open="typeModalOpen"
        :project-id="projectId"
        :types="nodeTypes"
        :type="editingType"
      />
    </template>
  </UDashboardPanel>
</template>
