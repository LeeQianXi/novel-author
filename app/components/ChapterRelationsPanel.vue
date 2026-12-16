<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { ChapterNodeRelation, ChapterPreviousCandidate, ChapterRelations } from '~/types/studio'
import { queryKeys } from '~/utils/queryKeys'
import {
  useChapterPreviousCandidatesQuery,
  useChapterRelationsQuery,
  useNovelLevelsQuery,
  useNovelNodesQuery,
  useNovelNodeTypesQuery
} from '~/composables/useStudioQueries'

const props = defineProps<{
  chapterId: string
  projectId: string
}>()

const toast = useToast()
const queryCache = useQueryCache()

const relationsQuery = useChapterRelationsQuery(() => props.chapterId)
const previousCandidatesQuery = useChapterPreviousCandidatesQuery(() => props.chapterId)
const nodesQuery = useNovelNodesQuery(() => props.projectId)
const nodeTypesQuery = useNovelNodeTypesQuery(() => props.projectId)
const levelsQuery = useNovelLevelsQuery(() => props.projectId)

await Promise.all([
  relationsQuery.refresh(),
  previousCandidatesQuery.refresh(),
  nodesQuery.refresh(),
  nodeTypesQuery.refresh(),
  levelsQuery.refresh()
])

const activeTab = ref('nodes')
const tabs = [
  { label: '节点', value: 'nodes', icon: 'i-lucide-network', slot: 'nodes' },
  { label: '前文', value: 'previous', icon: 'i-lucide-history', slot: 'previous' },
  { label: '校验', value: 'validation', icon: 'i-lucide-shield-check', slot: 'validation' }
]

const { data: relations } = relationsQuery
const nodeRelations = ref<ChapterNodeRelation[]>([])
const previousChapterIds = ref<string[]>([])
const previousSelection = ref<string[]>([])
const saving = ref(false)

watch(relations, (value) => {
  const next = value ?? {
    chapterId: props.chapterId,
    nodeRelations: [],
    previousChapterIds: []
  }
  nodeRelations.value = next.nodeRelations.map(item => ({ ...item }))
  previousChapterIds.value = [...next.previousChapterIds]
  previousSelection.value = [...next.previousChapterIds]
}, { immediate: true })

const nodes = computed(() => nodesQuery.data.value ?? [])
const nodeTypes = computed(() => nodeTypesQuery.data.value ?? [])
const levels = computed(() => levelsQuery.data.value ?? [])
const nodeById = computed(() => new Map(nodes.value.map(node => [node.id, node])))
const nodeTypeById = computed(() => new Map(nodeTypes.value.map(type => [type.id, type])))
const levelById = computed(() => new Map(levels.value.map(level => [level.id, level])))

function nodeTypeName(nodeId: string) {
  const node = nodeById.value.get(nodeId)
  return nodeTypeById.value.get(node?.nodeTypeId ?? '')?.name ?? '未分类'
}

function nodeLevelLabel(nodeId: string) {
  const node = nodeById.value.get(nodeId)
  const level = levelById.value.get(node?.levelId ?? '')
  return level ? `L${level.level} · ${level.name}` : ''
}

function nodeName(nodeId: string) {
  return nodeById.value.get(nodeId)?.name ?? nodeId
}

const nodeOptions = computed(() => nodes.value.map(node => ({
  value: node.id,
  label: `${node.name} · ${nodeTypeById.value.get(node.nodeTypeId)?.name ?? '未分类'}`
})))

const editingNodeId = ref<string | null>(null)
const draftNodeId = ref<string>()
const draftRelation = ref('')
const draftNote = ref('')

const availableNodeOptions = computed(() => nodeOptions.value.filter(option =>
  option.value === editingNodeId.value
  || !nodeRelations.value.some(relation => relation.nodeId === option.value)
))

const canSaveNodeRelation = computed(() =>
  Boolean(draftNodeId.value && draftRelation.value.trim())
)

function resetNodeForm() {
  editingNodeId.value = null
  draftNodeId.value = undefined
  draftRelation.value = ''
  draftNote.value = ''
}

function editNodeRelation(relation: ChapterNodeRelation) {
  editingNodeId.value = relation.nodeId
  draftNodeId.value = relation.nodeId
  draftRelation.value = relation.relation
  draftNote.value = relation.note
}

const previousCandidates = computed<ChapterPreviousCandidate[]>(() =>
  previousCandidatesQuery.data.value ?? []
)
const previousCandidateById = computed(() =>
  new Map(previousCandidates.value.map(candidate => [candidate.id, candidate]))
)
const previousOptions = computed(() => previousCandidates.value.map(candidate => ({
  value: candidate.id,
  label: `${candidate.volume} · ${candidate.title}`
})))
const previousSelectionItems = computed(() => previousSelection.value.map((id) => {
  return previousCandidateById.value.get(id) ?? {
    id,
    title: id,
    volume: '',
    summary: ''
  }
}))

function sameIdSet(left: string[], right: string[]) {
  if (left.length !== right.length) {
    return false
  }
  const rightSet = new Set(right)
  return left.every(id => rightSet.has(id))
}

const previousDirty = computed(() =>
  !sameIdSet(previousSelection.value, previousChapterIds.value)
)

async function persistRelations(input: {
  nodeRelations: ChapterNodeRelation[]
  previousChapterIds: string[]
}) {
  saving.value = true
  try {
    const next = await $fetch<ChapterRelations>(`/api/chapters/${props.chapterId}/relations`, {
      method: 'PUT',
      body: input
    })
    queryCache.setQueryData<ChapterRelations>(
      queryKeys.chapterRelations(props.chapterId),
      () => next
    )
    return true
  } catch (error) {
    toast.add({
      title: '保存关联失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
    return false
  } finally {
    saving.value = false
  }
}

async function saveNodeRelation() {
  if (!draftNodeId.value || !draftRelation.value.trim()) {
    return
  }
  const nextRelation: ChapterNodeRelation = {
    nodeId: draftNodeId.value,
    relation: draftRelation.value.trim(),
    note: draftNote.value.trim()
  }
  const nextRelations = editingNodeId.value
    ? nodeRelations.value.map(relation =>
        relation.nodeId === editingNodeId.value ? nextRelation : relation
      )
    : [...nodeRelations.value, nextRelation]

  const saved = await persistRelations({
    nodeRelations: nextRelations,
    previousChapterIds: previousSelection.value
  })
  if (saved) {
    resetNodeForm()
  }
}

async function removeNodeRelation(nodeId: string) {
  const saved = await persistRelations({
    nodeRelations: nodeRelations.value.filter(relation => relation.nodeId !== nodeId),
    previousChapterIds: previousSelection.value
  })
  if (saved && editingNodeId.value === nodeId) {
    resetNodeForm()
  }
}

function removePreviousChapter(id: string) {
  previousSelection.value = previousSelection.value.filter(item => item !== id)
}

async function savePreviousRelations() {
  if (!previousDirty.value) {
    return
  }
  await persistRelations({
    nodeRelations: nodeRelations.value,
    previousChapterIds: previousSelection.value
  })
}
</script>

<template>
  <UTabs
    v-model="activeTab"
    :items="tabs"
    color="primary"
    variant="link"
    :ui="{ list: 'w-full' }"
  >
    <template #nodes>
      <div class="space-y-4 pt-2">
        <form
          class="space-y-3 border-b border-default pb-4"
          @submit.prevent="saveNodeRelation"
        >
          <p class="text-xs font-medium text-highlighted">
            {{ editingNodeId ? '编辑节点关联' : '添加节点关联' }}
          </p>
          <UFormField label="节点">
            <USelectMenu
              v-model="draftNodeId"
              :items="availableNodeOptions"
              value-key="value"
              label-key="label"
              :search-input="{ placeholder: '搜索节点' }"
              placeholder="选择节点"
              class="w-full"
              :disabled="Boolean(editingNodeId)"
            />
          </UFormField>
          <UFormField label="关系">
            <UInput
              v-model="draftRelation"
              placeholder="出场 / 伏笔 / 引用"
              class="w-full"
            />
          </UFormField>
          <UFormField label="说明">
            <UTextarea
              v-model="draftNote"
              :rows="2"
              autoresize
              :maxrows="5"
              placeholder="关联说明（可选）"
              class="w-full"
            />
          </UFormField>
          <div class="flex items-center gap-2">
            <UButton
              type="submit"
              size="xs"
              :label="editingNodeId ? '保存' : '添加'"
              :loading="saving"
              :disabled="!canSaveNodeRelation || saving"
            />
            <UButton
              v-if="editingNodeId"
              type="button"
              size="xs"
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="saving"
              @click="resetNodeForm"
            />
          </div>
        </form>

        <div
          v-if="nodeRelations.length"
          class="divide-y divide-default"
        >
          <div
            v-for="relation in nodeRelations"
            :key="relation.nodeId"
            class="py-3 first:pt-0 last:pb-0"
          >
            <div class="flex items-start gap-2">
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-highlighted">
                  {{ nodeName(relation.nodeId) }}
                </p>
                <p class="mt-1 text-xs text-dimmed">
                  {{ nodeTypeName(relation.nodeId) }}
                  <span v-if="nodeLevelLabel(relation.nodeId)"> · {{ nodeLevelLabel(relation.nodeId) }}</span>
                </p>
                <p
                  v-if="relation.note"
                  class="mt-1.5 text-xs leading-5 text-muted"
                >
                  {{ relation.note }}
                </p>
              </div>
              <UBadge
                color="neutral"
                variant="subtle"
                size="xs"
              >
                {{ relation.relation }}
              </UBadge>
              <UButton
                icon="i-lucide-pencil"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="`编辑节点关联 ${nodeName(relation.nodeId)}`"
                title="编辑"
                :disabled="saving"
                @click="editNodeRelation(relation)"
              />
              <UButton
                icon="i-lucide-x"
                color="error"
                variant="ghost"
                size="xs"
                :aria-label="`移除节点关联 ${nodeName(relation.nodeId)}`"
                title="移除"
                :disabled="saving"
                @click="removeNodeRelation(relation.nodeId)"
              />
            </div>
          </div>
        </div>
        <p
          v-else
          class="text-sm text-muted"
        >
          尚未关联节点
        </p>
      </div>
    </template>

    <template #previous>
      <div class="space-y-4 pt-2">
        <USelectMenu
          v-model="previousSelection"
          :items="previousOptions"
          value-key="value"
          label-key="label"
          multiple
          :virtualize="true"
          :search-input="{ placeholder: '搜索前文章节' }"
          placeholder="选择前文章节"
          class="w-full"
        />
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs text-dimmed">
            {{ previousSelection.length }} 章已选
            <span
              v-if="previousDirty"
              class="ml-1 text-warning"
            >有未保存修改</span>
          </p>
          <UButton
            size="xs"
            label="保存关联"
            :loading="saving"
            :disabled="!previousDirty || saving"
            @click="savePreviousRelations"
          />
        </div>

        <div
          v-if="previousSelectionItems.length"
          class="divide-y divide-default"
        >
          <div
            v-for="item in previousSelectionItems"
            :key="item.id"
            class="py-3 first:pt-0 last:pb-0"
          >
            <div class="flex items-start gap-2">
              <div class="min-w-0 flex-1">
                <NuxtLink
                  :to="`/projects/${projectId}/chapters/${item.id}`"
                  class="block truncate text-sm font-medium text-highlighted transition hover:text-primary"
                >
                  {{ item.title }}
                </NuxtLink>
                <p
                  v-if="item.volume"
                  class="mt-0.5 text-xs text-dimmed"
                >
                  {{ item.volume }}
                </p>
                <p
                  v-if="item.summary"
                  class="mt-1 line-clamp-2 text-xs leading-5 text-muted"
                >
                  {{ item.summary }}
                </p>
              </div>
              <UButton
                icon="i-lucide-x"
                color="error"
                variant="ghost"
                size="xs"
                :aria-label="`移除前文关联 ${item.title}`"
                title="移除"
                :disabled="saving"
                @click="removePreviousChapter(item.id)"
              />
            </div>
          </div>
        </div>
        <p
          v-else
          class="text-sm text-muted"
        >
          尚未关联前文章节
        </p>
      </div>
    </template>

    <template #validation>
      <div class="pt-2">
        <UEmpty
          icon="i-lucide-shield-check"
          title="校验规则尚未实现"
          description="后续接入校验规则后，可在这里关联规则并查看校验结果。"
          variant="naked"
        />
      </div>
    </template>
  </UTabs>
</template>
