<!-- 编辑章节关联。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type {
  ChapterNodeRelationVo,
  ChapterPreviousCandidateVo,
  ChapterRelationsVo,
  ChapterRuleRelationVo,
  ValidationRuleVo
} from '~/types/vo'

const props = defineProps<{
  /** 章节ID。 */
  chapterId: string
  /** 项目ID。 */
  novelId: string
}>()

const toast = useToast()
const queryCache = useQueryCache()

const {
  data: relations,
  error: relationsQueryError,
  refresh: refreshRelations
} = useChapterRelationsQuery(() => props.novelId, () => props.chapterId)
const {
  data: previousCandidatesData,
  error: previousCandidatesError,
  refresh: refreshPreviousCandidates
} = useChapterPreviousCandidatesQuery(() => props.novelId, () => props.chapterId)
const {
  data: nodesData,
  error: nodesError,
  refresh: refreshNodes
} = useNovelNodesQuery(() => props.novelId)
const {
  data: nodeTypesData,
  error: nodeTypesError,
  refresh: refreshNodeTypes
} = useNovelNodeTypesQuery(() => props.novelId)
const {
  data: levelsData,
  error: levelsError,
  refresh: refreshLevels
} = useNovelLevelsQuery(() => props.novelId)
const {
  data: validationRulesData,
  error: validationRulesError,
  refresh: refreshValidationRules
} = useNovelValidationRulesQuery(() => props.novelId)
const loadError = computed(() => {
  const error = relationsQueryError.value
    ?? previousCandidatesError.value
    ?? nodesError.value
    ?? nodeTypesError.value
    ?? levelsError.value
    ?? validationRulesError.value
  return error ? getErrorMessage(error, '加载章节关联失败') : ''
})

/** 重试加载章节关联数据。 */
async function retryLoad() {
  await Promise.all([
    refreshRelations(),
    refreshPreviousCandidates(),
    refreshNodes(),
    refreshNodeTypes(),
    refreshLevels(),
    refreshValidationRules()
  ])
}

const RELATION_TABS = ['nodes', 'previous', 'validation', 'recall'] as const
/** 关系 Tab的类型定义。 */
type RelationTab = typeof RELATION_TABS[number]

const relationTabMeta: Record<RelationTab, { label: string, icon: string }> = {
  nodes: { label: '节点', icon: 'i-lucide-network' },
  previous: { label: '前文', icon: 'i-lucide-history' },
  validation: { label: '校验', icon: 'i-lucide-shield-check' },
  recall: { label: '召回', icon: 'i-lucide-search' }
}

const activeTab = ref<RelationTab>('nodes')
const tabs: { label: string, value: RelationTab, icon: string, slot: RelationTab }[] = RELATION_TABS.map(value => ({
  label: relationTabMeta[value].label,
  value,
  icon: relationTabMeta[value].icon,
  slot: value
}))

const nodeRelations = ref<ChapterNodeRelationVo[]>([])
const previousSelection = ref<string[]>([])
const ruleRelations = ref<ChapterRuleRelationVo[]>([])

watch(relations, (value) => {
  const next = value ?? {
    chapterId: props.chapterId,
    nodeRelations: [],
    previousChapterIds: [],
    ruleRelations: []
  }
  nodeRelations.value = next.nodeRelations.map(item => ({ ...item }))
  previousSelection.value = [...next.previousChapterIds]
  ruleRelations.value = (next.ruleRelations ?? []).map(item => ({ ...item }))
}, { immediate: true })

const nodes = computed(() => nodesData.value ?? [])
const nodeTypes = computed(() => nodeTypesData.value ?? [])
const levels = computed(() => levelsData.value ?? [])
const nodeById = computed(() => new Map(nodes.value.map(node => [node.id, node])))
const nodeTypeById = computed(() => new Map(nodeTypes.value.map(type => [type.id, type])))
const levelById = computed(() => new Map(levels.value.map(level => [level.id, level])))

/** 处理节点 类型 名称。
 * @param nodeId - 节点 ID
 */
function nodeTypeName(nodeId: string) {
  const node = nodeById.value.get(nodeId)
  return nodeTypeById.value.get(node?.nodeTypeId ?? '')?.name ?? '未分类'
}

/** 处理节点 层级 显示名称。
 * @param nodeId - 节点 ID
 */
function nodeLevelLabel(nodeId: string) {
  const node = nodeById.value.get(nodeId)
  const level = levelById.value.get(node?.levelId ?? '')
  return level ? `L${level.level} · ${level.name}` : ''
}

/** 处理节点 名称。
 * @param nodeId - 节点 ID
 */
function nodeName(nodeId: string) {
  return nodeById.value.get(nodeId)?.name ?? nodeId
}

const nodeOptions = computed(() => nodes.value.map(node => ({
  value: node.id,
  label: `${node.name} · ${nodeTypeById.value.get(node.nodeTypeId)?.name ?? '未分类'}`
})))

const editingNodeId = ref<string | null>(null)
const nodeFormOpen = ref(false)
const relationSchema = z.object({
  nodeId: z.string().min(1, '请选择节点'),
  relation: z.string().trim().min(1, '请填写关系'),
  note: z.string().trim()
})
type RelationSchema = z.output<typeof relationSchema>
const relationForm = reactive<Partial<RelationSchema>>({
  nodeId: '',
  relation: '',
  note: ''
})

const availableNodeOptions = computed(() => nodeOptions.value.filter(option =>
  option.value === editingNodeId.value
  || !nodeRelations.value.some(relation => relation.nodeId === option.value)
))

/** reset节点Form。 */
function resetNodeForm() {
  editingNodeId.value = null
  relationForm.nodeId = ''
  relationForm.relation = ''
  relationForm.note = ''
}

/** 创建节点 关系。 */
function createNodeRelation() {
  resetNodeForm()
  nodeFormOpen.value = true
}

/** 关闭节点 Form。 */
function closeNodeForm() {
  nodeFormOpen.value = false
  resetNodeForm()
}

/** 处理edit 节点 关系。
 * @param relation - 关系
 */
function editNodeRelation(relation: ChapterNodeRelationVo) {
  editingNodeId.value = relation.nodeId
  relationForm.nodeId = relation.nodeId
  relationForm.relation = relation.relation
  relationForm.note = relation.note
  nodeFormOpen.value = true
}

const previousCandidates = computed<ChapterPreviousCandidateVo[]>(() =>
  previousCandidatesData.value ?? []
)
const previousCandidateById = computed(() =>
  new Map(previousCandidates.value.map(candidate => [candidate.id, candidate]))
)
const immediatePreviousId = computed(() => previousCandidates.value.at(-1)?.id)
const immediatePrevious = computed(() => previousCandidates.value.at(-1) ?? null)
const previousOptions = computed(() => previousCandidates.value
  .filter(candidate => candidate.id !== immediatePreviousId.value)
  .map(candidate => ({
    value: candidate.id,
    label: `${candidate.volumeTitle} · ${candidate.title}`
  })))
const previousSelectionItems = computed(() => {
  const selected = previousSelection.value
    .filter(id => id !== immediatePreviousId.value)
    .map((id) => {
      return previousCandidateById.value.get(id) ?? {
        id,
        title: id,
        volumeTitle: '',
        summary: ''
      }
    })
  return immediatePrevious.value ? [immediatePrevious.value, ...selected] : selected
})

watch(immediatePreviousId, (id) => {
  if (id && previousSelection.value.includes(id)) {
    previousSelection.value = previousSelection.value.filter(item => item !== id)
  }
}, { immediate: true })

const validationRules = computed<ValidationRuleVo[]>(() =>
  validationRulesData.value ?? []
)
const ruleSeverityMeta: Record<ValidationRuleSeverity, { label: string, color: SemanticColor }> = {
  blocker: { label: '阻断', color: 'error' },
  warning: { label: '警告', color: 'warning' },
  suggestion: { label: '建议', color: 'info' }
}

const { mutateAsync: saveRelationsMutation, isLoading: saving } = useMutation({
  mutation: async (input: {
    /** 节点关联关系。 */
    nodeRelations: ChapterNodeRelationVo[]
    /** 前文章节ID 列表。 */
    previousChapterIds: string[]
    /** 规则关联关系。 */
    ruleRelations: ChapterRuleRelationVo[]
  }) => toChapterRelationsVo(await $fetch<ChapterRelationsDto>(`/api/novels/${props.novelId}/chapters/${props.chapterId}/relations`, {
    method: 'PUT',
    body: input
  })),
  /** 处理on 是否成功。
   * @param next - 下一个
   */
  onSuccess(next) {
    queryCache.setQueryData<ChapterRelationsVo>(
      queryKeys.chapterRelations(props.chapterId),
      () => next
    )
  }
})

/** 处理persist 关系集合。
 * @param input - 输入
 */
async function persistRelations(input: {
  /** 节点关联关系。 */
  nodeRelations: ChapterNodeRelationVo[]
  /** 前文章节ID 列表。 */
  previousChapterIds: string[]
  /** 规则关联关系。 */
  ruleRelations: ChapterRuleRelationVo[]
}) {
  try {
    await saveRelationsMutation(input)
    return true
  } catch (error) {
    toast.add({
      title: '保存关联失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
    return false
  }
}

/** 保存节点 关系。 */
async function saveNodeRelation(event: FormSubmitEvent<RelationSchema>) {
  const nextRelation: ChapterNodeRelationVo = event.data
  const nextRelations = editingNodeId.value
    ? nodeRelations.value.map(relation =>
        relation.nodeId === editingNodeId.value ? nextRelation : relation
      )
    : [...nodeRelations.value, nextRelation]

  const saved = await persistRelations({
    nodeRelations: nextRelations,
    previousChapterIds: previousSelection.value,
    ruleRelations: ruleRelations.value
  })
  if (saved) {
    resetNodeForm()
    nodeFormOpen.value = false
  }
}

/** 移除节点 关系。
 * @param nodeId - 节点 ID
 */
async function removeNodeRelation(nodeId: string) {
  const saved = await persistRelations({
    nodeRelations: nodeRelations.value.filter(relation => relation.nodeId !== nodeId),
    previousChapterIds: previousSelection.value,
    ruleRelations: ruleRelations.value
  })
  if (saved && editingNodeId.value === nodeId) {
    resetNodeForm()
  }
}

/** 更新前文 Selection。
 * @param ids - ID 列表
 */
async function updatePreviousSelection(ids: string[]) {
  const next = ids.filter(id => id !== immediatePreviousId.value)
  const previous = previousSelection.value
  previousSelection.value = next
  const saved = await persistRelations({
    nodeRelations: nodeRelations.value,
    previousChapterIds: next,
    ruleRelations: ruleRelations.value
  })
  if (!saved) {
    previousSelection.value = previous
  }
}

/** 移除前文 章节。
 * @param id - ID
 */
async function removePreviousChapter(id: string) {
  if (id === immediatePreviousId.value) {
    return
  }
  await updatePreviousSelection(previousSelection.value.filter(item => item !== id))
}

/** 判断是否为规则 是否启用。
 * @param rule - 规则
 */
function isRuleEnabled(rule: ValidationRuleVo) {
  return ruleRelations.value.find(relation => relation.ruleId === rule.id)?.enabled ?? rule.enabled
}

/** 处理toggle 规则 关系。
 * @param rule - 规则
 * @param enabled - 是否启用
 */
async function toggleRuleRelation(rule: ValidationRuleVo, enabled: boolean) {
  const exists = ruleRelations.value.some(relation => relation.ruleId === rule.id)
  let nextRelations: ChapterRuleRelationVo[]
  if (enabled === rule.enabled) {
    nextRelations = ruleRelations.value.filter(relation => relation.ruleId !== rule.id)
  } else if (exists) {
    nextRelations = ruleRelations.value.map(relation =>
      relation.ruleId === rule.id ? { ...relation, enabled } : relation
    )
  } else {
    nextRelations = [...ruleRelations.value, { ruleId: rule.id, enabled }]
  }

  const previousRelations = ruleRelations.value
  ruleRelations.value = nextRelations
  const saved = await persistRelations({
    nodeRelations: nodeRelations.value,
    previousChapterIds: previousSelection.value,
    ruleRelations: nextRelations
  })
  if (!saved) {
    ruleRelations.value = previousRelations
  }
}
</script>

<template>
  <InlineError
    v-if="loadError"
    title="加载章节关联失败"
    :message="loadError"
    class="mb-3"
    @retry="retryLoad"
  />
  <UTabs
    v-model="activeTab"
    :items="tabs"
    color="primary"
    variant="link"
    size="xs"
    :ui="{ list: 'w-full' }"
  >
    <template #nodes>
      <div class="space-y-4 pt-2">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-highlighted">
            本章节点
          </p>
          <UButton
            size="xs"
            icon="i-lucide-plus"
            label="添加节点"
            @click="createNodeRelation"
          />
        </div>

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
          :model-value="previousSelection"
          :items="previousOptions"
          value-key="value"
          label-key="label"
          multiple
          :virtualize="true"
          :search-input="{ placeholder: '搜索前文章节' }"
          placeholder="选择其他前文章节"
          class="w-full"
          @update:model-value="updatePreviousSelection"
        />
        <p class="text-xs leading-5 text-dimmed">
          上一章会自动携带，不写入前文关联记录；其他前文章节选择后自动保存。
        </p>
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs text-dimmed">
            {{ previousSelectionItems.length }} 章已关联
          </p>
          <span
            v-if="saving"
            class="text-xs text-dimmed"
          >保存中…</span>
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
                <div class="flex items-center gap-2">
                  <NuxtLink
                    :to="`/novels/${novelId}/chapters/${item.id}`"
                    class="block min-w-0 truncate text-sm font-medium text-highlighted transition hover:text-primary"
                  >
                    {{ item.title }}
                  </NuxtLink>
                  <UBadge
                    v-if="item.id === immediatePreviousId"
                    color="neutral"
                    variant="subtle"
                    size="xs"
                  >
                    上一章
                  </UBadge>
                </div>
                <p
                  v-if="item.volumeTitle"
                  class="mt-0.5 text-xs text-dimmed"
                >
                  {{ item.volumeTitle }}
                </p>
                <p
                  v-if="item.summary"
                  class="mt-1 line-clamp-2 text-xs leading-5 text-muted"
                >
                  {{ item.summary }}
                </p>
              </div>
              <UButton
                v-if="item.id !== immediatePreviousId"
                icon="i-lucide-x"
                color="error"
                variant="ghost"
                size="xs"
                :aria-label="`移除前文关联 ${item.title}`"
                title="移除"
                :disabled="saving"
                @click="removePreviousChapter(item.id)"
              />
              <UIcon
                v-else
                name="i-lucide-lock"
                class="mt-1 size-4 shrink-0 text-dimmed"
                title="上一章固定携带，不写入关联记录"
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
      <div class="space-y-4 pt-2">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-highlighted">
            本章校验规则
          </p>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            label="管理规则"
            :to="`/novels/${novelId}/validation-rules`"
          />
        </div>
        <p class="text-xs leading-5 text-dimmed">
          规则启用状态只作为默认值；这里的开关只影响当前章节。
        </p>

        <template v-if="validationRules.length">
          <div class="divide-y divide-default border-t border-default">
            <div
              v-for="rule in validationRules"
              :key="rule.id"
              class="py-3"
            >
              <div class="flex items-start gap-2">
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium text-highlighted">
                    {{ rule.name }}
                  </p>
                  <p class="mt-1 line-clamp-2 text-xs leading-5 text-muted">
                    {{ rule.instruction }}
                  </p>
                </div>
                <UBadge
                  :color="ruleSeverityMeta[rule.severity].color"
                  variant="subtle"
                  size="xs"
                >
                  {{ ruleSeverityMeta[rule.severity].label }}
                </UBadge>
                <USwitch
                  :model-value="isRuleEnabled(rule)"
                  :aria-label="`${isRuleEnabled(rule) ? '停用' : '启用'}章节规则 ${rule.name}`"
                  title="本章启用"
                  @update:model-value="toggleRuleRelation(rule, $event)"
                />
              </div>
            </div>
          </div>
        </template>

        <UEmpty
          v-else
          icon="i-lucide-shield-check"
          title="还没有校验规则"
          description="先在「校验规则」页面创建规则，再回到章节关联。"
          variant="naked"
        >
          <template #actions>
            <UButton
              size="xs"
              label="打开校验规则"
              :to="`/novels/${novelId}/validation-rules`"
            />
          </template>
        </UEmpty>
      </div>
    </template>

    <template #recall>
      <ChapterRecallPanel
        v-if="activeTab === 'recall'"
        :chapter-id="chapterId"
        :novel-id="novelId"
      />
    </template>
  </UTabs>

  <USlideover
    v-model:open="nodeFormOpen"
    side="left"
    :title="editingNodeId ? '编辑节点关联' : '添加节点关联'"
    :ui="{ content: 'sm:max-w-xl' }"
  >
    <template #body>
      <UForm
        id="node-relation-form"
        :schema="relationSchema"
        :state="relationForm"
        class="space-y-4"
        @submit="saveNodeRelation"
      >
        <UFormField
          label="节点"
          name="nodeId"
        >
          <USelectMenu
            v-model="relationForm.nodeId"
            :items="availableNodeOptions"
            value-key="value"
            label-key="label"
            :search-input="{ placeholder: '搜索节点' }"
            placeholder="选择节点"
            class="w-full"
            :disabled="Boolean(editingNodeId)"
          />
        </UFormField>
        <UFormField
          label="关系"
          name="relation"
        >
          <UInput
            v-model="relationForm.relation"
            placeholder="出场 / 伏笔 / 引用"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="说明"
          name="note"
        >
          <UTextarea
            v-model="relationForm.note"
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
            :disabled="saving"
          />
          <UButton
            type="button"
            size="xs"
            color="neutral"
            variant="ghost"
            label="取消"
            :disabled="saving"
            @click="closeNodeForm"
          />
        </div>
      </UForm>
    </template>
  </USlideover>
</template>
