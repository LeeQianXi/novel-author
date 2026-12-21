<!-- 展示指定类型的设定节点。 -->
<script setup lang="ts">
const route = useRoute()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const typeSlug = computed(() => String(route.params.type))
const novelQuery = useNovelQuery(novelId)
const nodeTypesQuery = useNovelNodeTypesQuery(novelId)
const nodesQuery = useNovelNodesQuery(novelId)
const levelsQuery = useNovelLevelsQuery(novelId)
await Promise.all([
  novelQuery.refresh(),
  nodeTypesQuery.refresh(),
  nodesQuery.refresh(),
  levelsQuery.refresh()
])
const { data: nodeTypes } = nodeTypesQuery
const { data: nodes } = nodesQuery
const { data: levels } = levelsQuery
const project = computed(() => novelStore.getNovel(novelId.value) ?? novelQuery.data.value)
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
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #title>
          <span class="node-type-title">
            <UIcon
              :name="nodeType.icon"
              class="node-type-title__icon"
            />
            <span>{{ nodeType.name }}</span>
          </span>
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="page-stack">
        <p
          v-if="nodeType.description"
          class="page-lead"
        >
          {{ nodeType.description }}
        </p>
        <NodeCollection
          :novel-id="novelId"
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
    class="node-type-missing"
    icon="i-lucide-shapes"
    title="找不到这个节点类型"
    variant="naked"
    size="xl"
    :actions="[{ label: '返回节点', icon: 'i-lucide-arrow-left', to: `/novels/${novelId}/nodes` }]"
  />
</template>

<style scoped>
.node-type-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.node-type-title__icon {
  width: 1.25rem;
  height: 1.25rem;
}

.node-type-missing {
  min-height: 60vh;
}
</style>
