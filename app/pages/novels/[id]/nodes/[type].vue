<!-- 展示指定类型的设定节点。 -->
<script setup lang="ts">
const route = useRoute()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const typeSlug = computed(() => String(route.params.type))
const { data: novel } = useNovelQuery(novelId)
const {
  data: nodeTypes,
  error: nodeTypesQueryError,
  isLoading: nodeTypesLoading,
  refresh: refreshNodeTypes
} = useNovelNodeTypesQuery(novelId)
const {
  data: nodes,
  error: nodesError,
  refresh: refreshNodes
} = useNovelNodesQuery(novelId)
const {
  data: levels,
  error: levelsError,
  refresh: refreshLevels
} = useNovelLevelsQuery(novelId)
const nodeTypesError = computed(() => (
  nodeTypesQueryError.value
    ? getErrorMessage(nodeTypesQueryError.value, '加载节点类型失败')
    : ''
))
const nodeDataError = computed(() => {
  const error = nodesError.value ?? levelsError.value
  return error ? getErrorMessage(error, '加载节点失败') : ''
})
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)
const nodeType = computed(() => nodeTypes.value.find(type => type.type === typeSlug.value))

/** 重试加载节点类型与节点数据。 */
async function retryNodeTypes() {
  await Promise.all([
    refreshNodeTypes(),
    refreshNodes(),
    refreshLevels()
  ])
}

/** 重试加载节点数据。 */
async function retryNodeData() {
  await Promise.all([
    refreshNodes(),
    refreshLevels()
  ])
}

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
        <InlineError
          v-if="nodeDataError"
          title="加载节点失败"
          :message="nodeDataError"
          @retry="retryNodeData"
        />
        <NodeCollection
          v-else
          :novel-id="novelId"
          :type-id="nodeType.id"
          :nodes="nodes"
          :node-types="nodeTypes"
          :levels="levels"
        />
      </div>
    </template>
  </UDashboardPanel>

  <UDashboardPanel
    v-else-if="nodeTypesError"
    id="node-type-panel"
  >
    <template #header>
      <UDashboardNavbar title="节点">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="page-stack">
        <InlineError
          title="加载节点类型失败"
          :message="nodeTypesError"
          @retry="retryNodeTypes"
        />
        <UButton
          class="self-start"
          color="neutral"
          variant="outline"
          icon="i-lucide-arrow-left"
          label="返回节点"
          :to="`/novels/${novelId}/nodes`"
        />
      </div>
    </template>
  </UDashboardPanel>

  <div
    v-else-if="nodeTypesLoading"
    class="node-type-missing node-type-loading"
  >
    <UIcon
      name="i-lucide-loader-circle"
      class="node-type-loading__icon animate-spin"
    />
  </div>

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

.node-type-loading {
  display: grid;
  place-items: center;
}

.node-type-loading__icon {
  width: 1.5rem;
  height: 1.5rem;
  color: var(--ui-text-muted);
}
</style>
