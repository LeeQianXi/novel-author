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

function nodePercent(typeId: string) {
  if (!nodes.value.length) {
    return 0
  }
  return Math.round(nodeCount(typeId) / nodes.value.length * 100)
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
      <div class="space-y-6">
        <section class="border-b border-default pb-6">
          <div class="max-w-4xl space-y-3">
            <h2 class="font-serif text-2xl font-semibold text-highlighted">
              节点类型说明
            </h2>
            <div class="space-y-3">
              <p class="text-base leading-7 text-default">
                节点类型用于定义节点有哪些字段。<code>type</code> 是类型的稳定标识，名称、图标和颜色用于识别类型；字段定义决定节点在新建与编辑时填写哪些内容。
              </p>
              <p class="text-sm leading-6 text-muted">
                修改字段定义会影响该类型节点的录入与展示；类型下仍有节点时不能移除类型。
              </p>
            </div>
          </div>
        </section>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(240px,1fr)] lg:items-start">
          <section>
            <h2 class="mb-3 font-serif text-lg font-semibold text-highlighted">
              类型列表
            </h2>
            <UPageColumns v-if="nodeTypes.length">
              <NodeTypeCard
                v-for="type in nodeTypes"
                :key="type.id"
                :type="type"
                :node-count="nodeCount(type.id)"
                @edit="openEditType"
              />
            </UPageColumns>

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
          </section>

          <section class="space-y-3">
            <h2 class="font-serif text-base font-semibold text-highlighted">
              节点分布
            </h2>
            <div
              v-if="nodeTypes.length"
              class="space-y-3"
            >
              <div
                v-for="type in nodeTypes"
                :key="type.id"
              >
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="text-default">
                    {{ type.name }}
                    <span class="text-dimmed">{{ type.type }}</span>
                  </span>
                  <span class="text-dimmed">{{ nodeCount(type.id) }} 个节点 · {{ nodePercent(type.id) }}%</span>
                </div>
                <UProgress
                  :model-value="nodePercent(type.id)"
                  size="xs"
                  class="mt-1.5"
                />
              </div>
            </div>
            <p
              v-else
              class="text-sm text-muted"
            >
              暂无节点类型
            </p>
          </section>
        </div>
      </div>

      <NodeTypeFormSlideover
        v-model:open="typeModalOpen"
        :project-id="projectId"
        :types="nodeTypes"
        :type="editingType"
      />
    </template>
  </UDashboardPanel>
</template>
