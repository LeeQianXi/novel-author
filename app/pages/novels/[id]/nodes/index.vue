<!-- 管理世界观设定节点。 -->
<script setup lang="ts">
import type { NodeTypeVo } from '~/types/vo'

const route = useRoute()
const novelStore = useNovelMetadataStore()
const toast = useToast()
const queryCache = useQueryCache()

const novelId = computed(() => String(route.params.id))
const { data: novel } = useNovelQuery(novelId)
const {
  data: nodes,
  error: nodesError,
  refresh: refreshNodes
} = useNovelNodesQuery(novelId)
const {
  data: nodeTypes,
  error: nodeTypesError,
  refresh: refreshNodeTypes
} = useNovelNodeTypesQuery(novelId)
const loadError = computed(() => {
  const error = nodesError.value ?? nodeTypesError.value
  return error ? getErrorMessage(error, '加载节点类型失败') : ''
})
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)

/** 重试加载节点与节点类型。 */
async function retryLoad() {
  await Promise.all([
    refreshNodes(),
    refreshNodeTypes()
  ])
}

const typeModalOpen = ref(false)
const editingType = ref<NodeTypeVo | null>(null)

/** 打开create 类型。 */
function openCreateType() {
  editingType.value = null
  typeModalOpen.value = true
}

/** 打开edit 类型。
 * @param type - 类型
 */
function openEditType(type: NodeTypeVo) {
  editingType.value = type
  typeModalOpen.value = true
}

/** 处理节点 数量。
 * @param typeId - 类型 ID
 */
function nodeCount(typeId: string) {
  return nodes.value.filter(node => node.nodeTypeId === typeId).length
}

/** 处理节点 Percent。
 * @param typeId - 类型 ID
 */
function nodePercent(typeId: string) {
  if (!nodes.value.length) {
    return 0
  }
  return Math.round(nodeCount(typeId) / nodes.value.length * 100)
}

const { mutateAsync: moveTypeMutation, isLoading: reorderingTypes } = useMutation({
  mutation: (input: { id: string, targetTypeId: string, position: 'before' | 'after' }) =>
    $fetch(`/api/novels/${novelId.value}/node-types/${input.id}/order`, {
      method: 'POST',
      body: {
        targetTypeId: input.targetTypeId,
        position: input.position
      }
    }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.nodeTypes(novelId.value) })
})

/** 移动类型。
 * @param type - 类型
 * @param direction - direction
 */
async function moveType(type: NodeTypeVo, direction: 'up' | 'down') {
  const index = nodeTypes.value.findIndex(item => item.id === type.id)
  const target = nodeTypes.value[direction === 'up' ? index - 1 : index + 1]
  if (index < 0 || !target) {
    return
  }
  try {
    await moveTypeMutation({
      id: type.id,
      targetTypeId: target.id,
      position: direction === 'up' ? 'before' : 'after'
    })
    toast.add({ title: '节点类型顺序已更新', color: 'success' })
  } catch (error) {
    toast.add({
      title: '调整节点类型顺序失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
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
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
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
      <div class="page-stack">
        <section class="page-intro">
          <div class="page-intro__body">
            <h2 class="page-intro__title">
              节点类型说明
            </h2>
            <p class="page-intro__lead">
              节点类型用于定义节点有哪些字段。<code>type</code> 是类型的稳定标识，名称、图标和颜色用于识别类型；字段定义决定节点在新建与编辑时填写哪些内容。
            </p>
            <p class="page-intro__hint">
              修改字段定义会影响该类型节点的录入与展示；类型下仍有节点时不能移除类型。
            </p>
          </div>
        </section>

        <InlineError
          v-if="loadError"
          title="加载节点类型失败"
          :message="loadError"
          @retry="retryLoad"
        />

        <div class="page-columns">
          <section>
            <div class="section-head">
              <h2 class="section-title">
                类型列表
              </h2>
            </div>
            <UPageColumns v-if="!loadError && nodeTypes.length">
              <NodeTypeCard
                v-for="(type, index) in nodeTypes"
                :key="type.id"
                :type="type"
                :node-count="nodeCount(type.id)"
                :can-move-up="index > 0"
                :can-move-down="index < nodeTypes.length - 1"
                :moving="reorderingTypes"
                @edit="openEditType"
                @move="direction => moveType(type, direction)"
              />
            </UPageColumns>

            <UEmpty
              v-else-if="!loadError"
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
            <p
              v-else
              class="page-intro__hint"
            >
              节点数据加载失败，请重试。
            </p>
          </section>

          <section>
            <div class="section-head">
              <h2 class="section-title section-title--small">
                节点分布
              </h2>
            </div>
            <div
              v-if="!loadError && nodeTypes.length"
              class="distribution-list"
            >
              <div
                v-for="type in nodeTypes"
                :key="type.id"
                class="distribution-row"
              >
                <div class="distribution-head">
                  <span class="distribution-name">
                    {{ type.name }}
                    <span class="distribution-code">{{ type.type }}</span>
                  </span>
                  <span class="distribution-meta">{{ nodeCount(type.id) }} 个节点 · {{ nodePercent(type.id) }}%</span>
                </div>
                <UProgress
                  :model-value="nodePercent(type.id)"
                  size="xs"
                  class="distribution-progress"
                />
              </div>
            </div>
            <p
              v-else
              class="page-intro__hint"
            >
              {{ loadError ? '节点数据加载失败' : '暂无节点类型' }}
            </p>
          </section>
        </div>
      </div>

      <NodeTypeFormSlideover
        v-model:open="typeModalOpen"
        :novel-id="novelId"
        :types="nodeTypes"
        :type="editingType"
      />
    </template>
  </UDashboardPanel>
</template>
