<!-- 管理设定层级。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { LevelVo } from '~/types/vo'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const { data: novel } = useNovelQuery(novelId)
const {
  data: levels,
  error: levelsError,
  refresh: refreshLevels
} = useNovelLevelsQuery(novelId)
const {
  data: nodes,
  error: nodesError,
  refresh: refreshNodes
} = useNovelNodesQuery(novelId)
const loadError = computed(() => {
  const error = levelsError.value ?? nodesError.value
  return error ? getErrorMessage(error, '加载层级失败') : ''
})
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)

/** 重试加载层级与节点。 */
async function retryLoad() {
  await Promise.all([
    refreshLevels(),
    refreshNodes()
  ])
}

const formOpen = ref(false)
const editingLevel = ref<LevelVo | null>(null)

const migrateOpen = ref(false)
const migratingLevel = ref<LevelVo | null>(null)
const migrateSchema = z.object({
  targetLevelId: z.string().min(1, '请选择目标层级')
})
type MigrateSchema = z.output<typeof migrateSchema>
const migrateForm = reactive<Partial<MigrateSchema>>({
  targetLevelId: ''
})

const removeOpen = ref(false)
const removingLevel = ref<LevelVo | null>(null)
const removeSchema = z.object({
  confirm: z.string()
}).superRefine((value, ctx) => {
  if (value.confirm !== removingLevel.value?.name) {
    ctx.addIssue({ code: 'custom', message: '输入的名称不匹配', path: ['confirm'] })
  }
})
type RemoveSchema = z.output<typeof removeSchema>
const removeForm = reactive<Partial<RemoveSchema>>({
  confirm: ''
})

const { mutateAsync: migrateLevelMutation, isLoading: migrating } = useMutation({
  mutation: (input: { levelId: string, targetLevelId: string }) => $fetch<MigratedResultDto>(
    `/api/novels/${novelId.value}/levels/${input.levelId}/migrate`,
    {
      method: 'POST',
      body: { targetLevelId: input.targetLevelId }
    }
  ),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.nodes(novelId.value) })
})

const { mutateAsync: removeLevelMutation, isLoading: removing } = useMutation({
  mutation: (id: string) => $fetch<DeleteLevelResultDto>(`/api/novels/${novelId.value}/levels/${id}`, { method: 'DELETE' }),
  /** on是否成功。 */
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.levels(novelId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.nodes(novelId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 处理层级 节点 数量。
 * @param levelId - 层级 ID
 */
function levelNodeCount(levelId: string) {
  return nodes.value.filter(node => node.levelId === levelId).length
}

/** 处理节点 Percent。
 * @param levelId - 层级 ID
 */
function nodePercent(levelId: string) {
  if (!nodes.value.length) {
    return 0
  }
  return Math.round(levelNodeCount(levelId) / nodes.value.length * 100)
}

const migrateTargetItems = computed(() => levels.value
  .filter(level => level.id !== migratingLevel.value?.id)
  .map(level => ({
    label: `L${level.level} · ${level.name}`,
    value: level.id
  }))
)

const removingNodeCount = computed(() => removingLevel.value ? levelNodeCount(removingLevel.value.id) : 0)
/** 打开create。 */
function openCreate() {
  editingLevel.value = null
  formOpen.value = true
}

/** 打开edit。
 * @param level - 层级
 */
function openEdit(level: LevelVo) {
  editingLevel.value = level
  formOpen.value = true
}

/** 打开migrate。
 * @param level - 层级
 */
function openMigrate(level: LevelVo) {
  migratingLevel.value = level
  migrateForm.targetLevelId = ''
  migrateOpen.value = true
}

/** 打开remove。
 * @param level - 层级
 */
function openRemove(level: LevelVo) {
  removingLevel.value = level
  removeForm.confirm = ''
  removeOpen.value = true
}

/** 迁移节点列表。 */
async function migrateNodes(event: FormSubmitEvent<MigrateSchema>) {
  const source = migratingLevel.value
  if (!source) {
    return
  }

  const sourceName = source.name
  const targetName = levels.value.find(level => level.id === event.data.targetLevelId)?.name ?? ''

  try {
    const result = await migrateLevelMutation({
      levelId: source.id,
      targetLevelId: event.data.targetLevelId
    })
    toast.add({
      title: `已将 ${result.migrated} 个节点从「${sourceName}」迁移到「${targetName}」`,
      color: 'success'
    })
    migrateOpen.value = false
  } catch (error) {
    toast.add({
      title: '迁移节点失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

/** 移除层级。 */
async function removeLevel() {
  const level = removingLevel.value
  if (!level) {
    return
  }

  try {
    const result = await removeLevelMutation(level.id)
    toast.add({
      title: `已删除层级「${level.name}」`,
      description: result.removedNodes ? `同时删除了 ${result.removedNodes} 个节点` : undefined,
      color: 'success'
    })
    removeOpen.value = false
  } catch (error) {
    toast.add({
      title: '删除层级失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

useHead({
  title: () => project.value ? `${project.value.title} · 层级管理` : '层级管理'
})
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-levels-panel"
  >
    <template #header>
      <UDashboardNavbar title="层级管理">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            icon="i-lucide-plus"
            label="新建层级"
            @click="openCreate"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="page-stack">
        <section class="page-intro">
          <div class="page-intro__body">
            <h2 class="page-intro__title">
              层级说明
            </h2>
            <p class="page-intro__lead">
              层级用于给节点分层。<code>level</code> 是实际层级值，决定排序和显示标签；<code>L0</code> 只是按 level 生成的标签，名称与说明用于识别层级。
            </p>
            <p class="page-intro__hint">
              节点上会显示 L 前缀标签和层级名称；修改 level 会改变排序与显示。迁移节点会把该层级下的全部节点移到目标层级。
            </p>
          </div>
        </section>

        <InlineError
          v-if="loadError"
          title="加载层级失败"
          :message="loadError"
          @retry="retryLoad"
        />

        <div class="page-columns">
          <section>
            <div class="section-head">
              <h2 class="section-title">
                层级列表
              </h2>
            </div>
            <UPageColumns v-if="!loadError && levels.length">
              <LevelCard
                v-for="level in levels"
                :key="level.id"
                :level="level"
                :node-count="levelNodeCount(level.id)"
                :can-migrate="levels.length > 1"
                @edit="openEdit"
                @migrate="openMigrate"
                @remove="openRemove"
              />
            </UPageColumns>

            <UEmpty
              v-else-if="!loadError"
              icon="i-lucide-layers"
              title="暂无层级"
              variant="naked"
            >
              <template #actions>
                <UButton
                  icon="i-lucide-plus"
                  label="新建层级"
                  @click="openCreate"
                />
              </template>
            </UEmpty>
            <p
              v-else
              class="page-intro__hint"
            >
              层级数据加载失败，请重试。
            </p>
          </section>

          <section>
            <div class="section-head">
              <h2 class="section-title section-title--small">
                节点分布
              </h2>
            </div>
            <div
              v-if="!loadError && levels.length"
              class="distribution-list"
            >
              <div
                v-for="level in levels"
                :key="level.id"
                class="distribution-row"
              >
                <div class="distribution-head">
                  <span class="distribution-name">
                    {{ level.name }}
                    <span class="distribution-code">L{{ level.level }}</span>
                  </span>
                  <span class="distribution-meta">{{ levelNodeCount(level.id) }} 个节点 · {{ nodePercent(level.id) }}%</span>
                </div>
                <UProgress
                  :model-value="nodePercent(level.id)"
                  size="xs"
                  class="distribution-progress"
                />
              </div>
            </div>
            <p
              v-else
              class="page-intro__hint"
            >
              {{ loadError ? '层级数据加载失败' : '暂无层级' }}
            </p>
          </section>
        </div>
      </div>

      <LevelFormSlideover
        v-model:open="formOpen"
        :novel-id="novelId"
        :levels="levels"
        :level="editingLevel"
      />

      <UModal
        v-model:open="migrateOpen"
        title="迁移节点"
      >
        <template #body>
          <UForm
            v-if="migratingLevel"
            id="level-migrate-form"
            :schema="migrateSchema"
            :state="migrateForm"
            class="modal-body"
            @submit="migrateNodes"
          >
            <p>
              将「{{ migratingLevel.name }}」下的 {{ levelNodeCount(migratingLevel.id) }} 个节点迁移到：
            </p>
            <UFormField
              label="目标层级"
              name="targetLevelId"
            >
              <USelect
                v-model="migrateForm.targetLevelId"
                :items="migrateTargetItems"
                placeholder="选择目标层级"
                class="w-full"
              />
            </UFormField>
          </UForm>
        </template>
        <template #footer>
          <div class="modal-actions">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              @click="migrateOpen = false"
            />
            <UButton
              type="submit"
              form="level-migrate-form"
              icon="i-lucide-route"
              label="迁移"
              :loading="migrating"
              :disabled="migrating"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="removeOpen"
        title="删除层级"
      >
        <template #body>
          <UForm
            v-if="removingLevel"
            id="level-remove-form"
            :schema="removeSchema"
            :state="removeForm"
            class="modal-body"
            @submit="removeLevel"
          >
            <p>
              删除「{{ removingLevel.name }}」后，该层级下的 {{ removingNodeCount }} 个节点也会一并删除，且不可恢复。
            </p>
            <UFormField
              :label="`请输入「${removingLevel.name}」以确认`"
              name="confirm"
            >
              <UInput
                v-model="removeForm.confirm"
                :placeholder="removingLevel.name"
                class="w-full"
              />
            </UFormField>
          </UForm>
        </template>
        <template #footer>
          <div class="modal-actions">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              @click="removeOpen = false"
            />
            <UButton
              type="submit"
              form="level-remove-form"
              color="error"
              icon="i-lucide-trash-2"
              label="删除"
              :loading="removing"
              :disabled="removing"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
