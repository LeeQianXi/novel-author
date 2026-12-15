<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Level } from '~/types/studio'
import {
  useNovelLevelsQuery,
  useNovelNodesQuery,
  useNovelQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const levelsQuery = useNovelLevelsQuery(projectId)
const nodesQuery = useNovelNodesQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  levelsQuery.refresh(),
  nodesQuery.refresh()
])
const { data: levels } = levelsQuery
const { data: nodes } = nodesQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

const formOpen = ref(false)
const editingLevel = ref<Level | null>(null)

const migrateOpen = ref(false)
const migratingLevel = ref<Level | null>(null)
const migrateTargetId = ref('')

const removeOpen = ref(false)
const removingLevel = ref<Level | null>(null)
const removeConfirm = ref('')

function levelNodeCount(levelId: string) {
  return nodes.value.filter(node => node.levelId === levelId).length
}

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
const canRemove = computed(() => Boolean(
  removingLevel.value
  && removeConfirm.value === removingLevel.value.name
))

function openCreate() {
  editingLevel.value = null
  formOpen.value = true
}

function openEdit(level: Level) {
  editingLevel.value = level
  formOpen.value = true
}

function openMigrate(level: Level) {
  migratingLevel.value = level
  migrateTargetId.value = ''
  migrateOpen.value = true
}

function openRemove(level: Level) {
  removingLevel.value = level
  removeConfirm.value = ''
  removeOpen.value = true
}

async function migrateNodes() {
  if (!migratingLevel.value || !migrateTargetId.value) {
    toast.add({ title: '请选择目标层级', color: 'warning' })
    return
  }

  const sourceName = migratingLevel.value.name
  const targetName = levels.value.find(level => level.id === migrateTargetId.value)?.name ?? ''

  try {
    const result = await $fetch<{ migrated: number }>(`/api/levels/${migratingLevel.value.id}/migrate`, {
      method: 'POST',
      body: { targetLevelId: migrateTargetId.value }
    })
    await queryCache.invalidateQueries({ key: queryKeys.nodes(projectId.value) })
    toast.add({
      title: `已将 ${result.migrated} 个节点从「${sourceName}」迁移到「${targetName}」`,
      color: 'success'
    })
    migrateOpen.value = false
  } catch (error) {
    toast.add({
      title: '迁移节点失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

async function removeLevel() {
  if (!removingLevel.value || !canRemove.value) {
    return
  }

  const level = removingLevel.value
  try {
    const result = await $fetch<{ removedNodes: number }>(`/api/levels/${level.id}`, {
      method: 'DELETE'
    })
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.levels(projectId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.nodes(projectId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
    toast.add({
      title: `已删除层级「${level.name}」`,
      description: result.removedNodes ? `同时删除了 ${result.removedNodes} 个节点` : undefined,
      color: 'success'
    })
    removeOpen.value = false
  } catch (error) {
    toast.add({
      title: '删除层级失败',
      description: error instanceof Error ? error.message : '请稍后重试',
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
      <div class="space-y-6">
        <section class="border-b border-default pb-6">
          <div class="max-w-4xl space-y-3">
            <h2 class="font-serif text-2xl font-semibold text-highlighted">
              层级说明
            </h2>
            <div class="space-y-3">
              <p class="text-base leading-7 text-default">
                层级用于给节点分层。<code>level</code> 是实际层级值，决定排序和显示标签；<code>L0</code> 只是按 level 生成的标签，名称与说明用于识别层级。
              </p>
              <p class="text-sm leading-6 text-muted">
                节点上会显示 L 前缀标签和层级名称；修改 level 会改变排序与显示。迁移节点会把该层级下的全部节点移到目标层级。
              </p>
            </div>
          </div>
        </section>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(240px,1fr)] lg:items-start">
          <section>
            <h2 class="mb-3 font-serif text-lg font-semibold text-highlighted">
              层级列表
            </h2>
            <UPageColumns v-if="levels.length">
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
              v-else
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
          </section>

          <section class="space-y-3">
            <h2 class="font-serif text-base font-semibold text-highlighted">
              节点分布
            </h2>
            <div
              v-if="levels.length"
              class="space-y-3"
            >
              <div
                v-for="level in levels"
                :key="level.id"
              >
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="text-default">
                    {{ level.name }}
                    <span class="text-dimmed">L{{ level.level }}</span>
                  </span>
                  <span class="text-dimmed">{{ levelNodeCount(level.id) }} 个节点 · {{ nodePercent(level.id) }}%</span>
                </div>
                <UProgress
                  :model-value="nodePercent(level.id)"
                  size="xs"
                  class="mt-1.5"
                />
              </div>
            </div>
            <p
              v-else
              class="text-sm text-muted"
            >
              暂无层级
            </p>
          </section>
        </div>
      </div>

      <LevelFormSlideover
        v-model:open="formOpen"
        :project-id="projectId"
        :levels="levels"
        :level="editingLevel"
      />

      <UModal
        v-model:open="migrateOpen"
        title="迁移节点"
      >
        <template #body>
          <div
            v-if="migratingLevel"
            class="space-y-4"
          >
            <p class="text-sm leading-6 text-muted">
              将「{{ migratingLevel.name }}」下的 {{ levelNodeCount(migratingLevel.id) }} 个节点迁移到：
            </p>
            <UFormField label="目标层级">
              <USelect
                v-model="migrateTargetId"
                :items="migrateTargetItems"
                placeholder="选择目标层级"
                class="w-full"
              />
            </UFormField>
          </div>
        </template>
        <template #footer>
          <div class="flex w-full items-center justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              @click="migrateOpen = false"
            />
            <UButton
              icon="i-lucide-route"
              label="迁移"
              :disabled="!migrateTargetId"
              @click="migrateNodes"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="removeOpen"
        title="删除层级"
      >
        <template #body>
          <div
            v-if="removingLevel"
            class="space-y-4"
          >
            <p class="text-sm leading-6 text-muted">
              删除「{{ removingLevel.name }}」后，该层级下的 {{ removingNodeCount }} 个节点也会一并删除，且不可恢复。
            </p>
            <UFormField :label="`请输入「${removingLevel.name}」以确认`">
              <UInput
                v-model="removeConfirm"
                :placeholder="removingLevel.name"
                class="w-full"
              />
            </UFormField>
          </div>
        </template>
        <template #footer>
          <div class="flex w-full items-center justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              @click="removeOpen = false"
            />
            <UButton
              color="error"
              icon="i-lucide-trash-2"
              label="删除"
              :disabled="!canRemove"
              @click="removeLevel"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
