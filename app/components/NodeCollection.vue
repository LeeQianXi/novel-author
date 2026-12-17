<!-- 组织设定节点列表。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { CanonNode, Level, NodeType } from '~/types/studio'
import { queryKeys } from '~/utils/queryKeys'
import { formatNodeFieldValue } from '~/utils/studio'

const props = defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 类型ID。 */
  typeId: string
  /** 节点列表。 */
  nodes: CanonNode[]
  /** 节点类型列表。 */
  nodeTypes: NodeType[]
  /** 层级列表。 */
  levels: Level[]
}>()

const toast = useToast()
const queryCache = useQueryCache()

const scopeNodes = computed(() => props.nodes.filter(node => node.nodeTypeId === props.typeId))

const search = ref('')
const levelFilter = ref('all')

const levelFilterItems = computed(() => [
  { label: '全部层级', value: 'all' },
  ...props.levels.map(level => ({
    label: `L${level.level} · ${level.name}`,
    value: level.id
  }))
])

/** 处理节点 类型 By ID。
 * @param typeId - 类型 ID
 */
function nodeTypeById(typeId: string) {
  return props.nodeTypes.find(type => type.id === typeId)
}

/** 处理层级 By ID。
 * @param levelId - 层级 ID
 */
function levelById(levelId: string) {
  return props.levels.find(level => level.id === levelId)
}

/** 处理searchable 数据。
 * @param node - 节点
 */
function searchableData(node: CanonNode) {
  return Object.values(node.data)
    .map(value => typeof value === 'string' ? value : formatNodeFieldValue(value))
    .join(' ')
}

const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return scopeNodes.value.filter((node) => {
    if (levelFilter.value !== 'all' && node.levelId !== levelFilter.value) {
      return false
    }
    if (keyword) {
      const text = `${node.name} ${node.description ?? ''} ${searchableData(node)}`.toLowerCase()
      if (!text.includes(keyword)) {
        return false
      }
    }
    return true
  })
})

const deleteOpen = ref(false)
const formOpen = ref(false)
const editingNode = ref<CanonNode | null>(null)

/** 处理节点 类型 Of。
 * @param node - 节点
 */
function nodeTypeOf(node: CanonNode) {
  return nodeTypeById(node.nodeTypeId)
}

/** 处理层级 Of。
 * @param node - 节点
 */
function levelOf(node: CanonNode) {
  return levelById(node.levelId)
}

/** 打开create 节点。 */
function openCreateNode() {
  if (!props.nodeTypes.length) {
    toast.add({
      title: '请先创建节点类型',
      color: 'warning'
    })
    return
  }
  if (!props.levels.length) {
    toast.add({
      title: '请先创建层级',
      color: 'warning'
    })
    return
  }
  editingNode.value = null
  formOpen.value = true
}

/** 打开edit 节点。
 * @param node - 节点
 */
function openEditNode(node: CanonNode) {
  editingNode.value = node
  formOpen.value = true
}

/** 处理节点 Remove。
 * @param node - 节点
 */
function handleNodeRemove(node: CanonNode) {
  formOpen.value = false
  editingNode.value = node
  deleteOpen.value = true
}

/** confirmRemove。 */
async function confirmRemove() {
  if (!editingNode.value) {
    return
  }
  const id = editingNode.value.id
  const name = editingNode.value.name
  try {
    await removeNodeMutation(id)
    deleteOpen.value = false
    editingNode.value = null
    toast.add({ title: `已移除节点「${name}」`, color: 'success' })
  } catch (error) {
    toast.add({
      title: '移除节点失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

const { mutateAsync: removeNodeMutation, isLoading: removing } = useMutation({
  mutation: (id: string) => $fetch(`/api/nodes/${id}`, { method: 'DELETE' }),
  /** on是否成功。 */
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.nodes(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

watch([() => props.projectId, () => props.typeId], () => {
  search.value = ''
  levelFilter.value = 'all'
  formOpen.value = false
  deleteOpen.value = false
  editingNode.value = null
})
</script>

<template>
  <div>
    <div class="node-toolbar">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        size="sm"
        placeholder="搜索名称、说明或字段值"
        class="node-toolbar__search"
      />
      <USelect
        v-model="levelFilter"
        :items="levelFilterItems"
        size="sm"
        class="node-toolbar__filter"
      />
      <div class="node-toolbar__actions">
        <span class="node-toolbar__count">{{ filtered.length }} 个节点</span>
        <UButton
          icon="i-lucide-plus"
          label="新建节点"
          @click="openCreateNode"
        />
      </div>
    </div>

    <UPageColumns
      v-if="filtered.length"
      class="node-grid"
    >
      <NodeCard
        v-for="node in filtered"
        :key="node.id"
        :node="node"
        :node-type="nodeTypeOf(node)"
        :level="levelOf(node)"
        @edit="openEditNode"
      />
    </UPageColumns>

    <UEmpty
      v-else
      class="node-empty"
      icon="i-lucide-shapes"
      title="没有匹配的节点"
      size="md"
    >
      <template #actions>
        <UButton
          icon="i-lucide-plus"
          label="新建节点"
          @click="openCreateNode"
        />
      </template>
    </UEmpty>

    <NodeFormSlideover
      v-model:open="formOpen"
      :project-id="projectId"
      :node-types="nodeTypes"
      :levels="levels"
      :type-id="typeId"
      :node="editingNode"
      @remove="handleNodeRemove"
    />

    <UModal
      v-model:open="deleteOpen"
      title="移除节点"
      :description="editingNode ? `确定移除「${editingNode.name}」？` : '确定移除这个节点？'"
    >
      <template #footer>
        <div class="modal-actions">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="deleteOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            label="移除"
            :loading="removing"
            :disabled="removing"
            @click="confirmRemove"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.node-toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.node-toolbar__search {
  width: 100%;
}

.node-toolbar__filter {
  width: 10rem;
}

.node-toolbar__actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.node-toolbar__count {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

@media (min-width: 640px) {
  .node-toolbar {
    flex-direction: row;
    align-items: center;
  }

  .node-toolbar__search {
    max-width: 20rem;
  }

  .node-toolbar__actions {
    margin-left: auto;
  }
}

.node-grid,
.node-empty {
  margin-top: 1rem;
}
</style>
