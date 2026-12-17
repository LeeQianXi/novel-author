<!-- 管理小说分卷。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { z } from 'zod'
import type { Project, Volume, VolumeStatus } from '~/types/studio'
import { VOLUME_STATUSES } from '~/types/enums'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { nextSortOrder } from '~/utils/sortOrder'
import { formatVolumeNumber, formatVolumeTitle, VOLUME_STATUS_META } from '~/utils/studio'

const props = defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 分卷列表。 */
  volumes: Volume[]
  /** 章节Counts。 */
  chapterCounts: Record<string, number>
}>()

const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const NEW_VOLUME_ID = '__new_volume__'

const editingId = ref<string | null>(null)
const migrateOpen = ref(false)
const migratingVolume = ref<Volume | null>(null)
const migrateForm = reactive({
  targetVolumeId: ''
})
const dragIndex = ref<number | null>(null)
const dragOverIndex = ref<number | null>(null)
const volumeKeySequence = ref(0)

const editForm = reactive<{
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string
  /** 状态。 */
  status: VolumeStatus
}>({
  title: '',
  description: '',
  status: 'planned'
})

const volumeSchema = z.object({
  title: z.string().trim().min(1, '请填写卷名'),
  description: z.string(),
  status: z.enum(VOLUME_STATUSES, '卷状态无效')
}).superRefine((value, ctx) => {
  if (props.volumes.some(volume => volume.title === value.title && volume.id !== editingId.value)) {
    ctx.addIssue({ code: 'custom', message: `卷名重复：${value.title}`, path: ['title'] })
  }
})

const migrateSchema = z.object({
  targetVolumeId: z.string().min(1, '请选择目标卷')
})

const statusItems = computed(() => (Object.entries(VOLUME_STATUS_META) as [VolumeStatus, { label: string }][])
  .map(([value, meta]) => ({ label: meta.label, value })))

const displayVolumes = computed<Volume[]>(() => {
  if (editingId.value !== NEW_VOLUME_ID) {
    return props.volumes
  }
  return [
    ...props.volumes,
    {
      id: NEW_VOLUME_ID,
      title: '',
      description: null,
      status: 'planned',
      sortOrder: nextSortOrder(props.volumes)
    }
  ]
})

const migrateTargetItems = computed(() => {
  const sourceId = migratingVolume.value?.id
  return props.volumes
    .map((volume, index) => ({
      label: formatVolumeTitle(index, volume.title),
      value: volume.id
    }))
    .filter(item => item.value !== sourceId)
})

const migratingChapterCount = computed(() => {
  return migratingVolume.value ? volumeChapterCount(migratingVolume.value) : 0
})

/** 处理分卷 章节 数量。
 * @param volume - 分卷
 */
function volumeChapterCount(volume: Volume) {
  return props.chapterCounts[volume.title] ?? 0
}

/** 处理分卷 Delete Disabled。
 * @param volume - 分卷
 */
function volumeDeleteDisabled(volume: Volume) {
  return props.volumes.length === 1 || volumeChapterCount(volume) > 0
}

/** 处理分卷 Delete 标题。
 * @param volume - 分卷
 */
function volumeDeleteTitle(volume: Volume) {
  if (props.volumes.length === 1) {
    return '至少保留一个卷'
  }
  const count = volumeChapterCount(volume)
  return count > 0 ? `该卷仍有 ${count} 章，请先迁移章节` : '删除卷'
}

/** 处理分卷 Display 标题。
 * @param volume - 分卷
 */
function volumeDisplayTitle(volume: Volume) {
  const index = props.volumes.findIndex(item => item.id === volume.id)
  return index >= 0 ? formatVolumeTitle(index, volume.title) : volume.title
}

/** 下一个分卷ID。 */
function nextVolumeId() {
  while (true) {
    volumeKeySequence.value += 1
    const id = `volume-${Date.now()}-${volumeKeySequence.value}`
    if (!props.volumes.some(volume => volume.id === id)) {
      return id
    }
  }
}

/** invalidate分卷Queries。 */
async function invalidateVolumeQueries() {
  await Promise.all([
    queryCache.invalidateQueries({ key: queryKeys.novels() }),
    queryCache.invalidateQueries({ key: queryKeys.novel(props.projectId), exact: true }),
    queryCache.invalidateQueries({ key: queryKeys.chapters(props.projectId) }),
    queryCache.invalidateQueries({ key: queryKeys.chapterStats(props.projectId) }),
    queryCache.invalidateQueries({ key: queryKeys.dashboard() }),
    queryCache.invalidateQueries({ key: queryKeys.chapterPages(props.projectId) })
  ])
}

const { mutateAsync: patchVolumesMutation, isLoading: savingVolumes } = useMutation({
  mutation: (volumes: Volume[]) => $fetch<Project>(`/api/novels/${props.projectId}`, {
    method: 'PATCH',
    body: { volumes }
  }),
  /** 处理on 是否成功。
   * @param updated - 更新时间
   */
  async onSuccess(updated) {
    novelStore.upsert(updated)
    await invalidateVolumeQueries()
  }
})

const { mutateAsync: reorderVolumesMutation, isLoading: reorderingVolumes } = useMutation({
  mutation: (input: {
    /** 分卷ID。 */
    volumeId: string
    /** target分卷ID。 */
    targetVolumeId: string
    /** 位置。 */
    position: 'before' | 'after'
  }) => $fetch(`/api/volumes/${input.volumeId}/order`, {
    method: 'POST',
    body: {
      targetVolumeId: input.targetVolumeId,
      position: input.position
    }
  }),
  onSuccess: () => invalidateVolumeQueries()
})

const { mutateAsync: migrateMutation, isLoading: migrating } = useMutation({
  mutation: (input: { volumeId: string, targetVolumeId: string }) => $fetch<{ migrated: number }>(
    `/api/volumes/${input.volumeId}/migrate`,
    {
      method: 'POST',
      body: { targetVolumeId: input.targetVolumeId }
    }
  ),
  /** on是否成功。 */
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.chapters(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.chapterStats(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.chapterPages(props.projectId) })
    ])
  }
})

const saving = computed(() => savingVolumes.value || migrating.value || reorderingVolumes.value)

/** 处理persist 分卷列表。
 * @param volumes - 分卷列表
 * @param success - 是否成功
 */
async function persistVolumes(volumes: Volume[], success: string) {
  try {
    await patchVolumesMutation(volumes)
    toast.add({ title: success, color: 'success' })
    return true
  } catch (error) {
    toast.add({
      title: '保存卷设置失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
    return false
  }
}

/** 启动edit。
 * @param volume - 分卷
 */
function startEdit(volume: Volume) {
  if (saving.value || editingId.value) {
    return
  }
  editingId.value = volume.id
  editForm.title = volume.title
  editForm.description = volume.description ?? ''
  editForm.status = volume.status
}

/** 启动add。 */
function startAdd() {
  if (saving.value || editingId.value) {
    return
  }
  editingId.value = NEW_VOLUME_ID
  editForm.title = ''
  editForm.description = ''
  editForm.status = 'planned'
}

/** 打开migrate。
 * @param volume - 分卷
 */
function openMigrate(volume: Volume) {
  if (saving.value || editingId.value || props.volumes.length < 2 || volumeChapterCount(volume) === 0) {
    return
  }
  migratingVolume.value = volume
  migrateForm.targetVolumeId = ''
  migrateOpen.value = true
}

/** 迁移章节列表。 */
async function migrateChapters() {
  const source = migratingVolume.value
  const target = props.volumes.find(volume => volume.id === migrateForm.targetVolumeId)
  if (!source || !target) {
    return
  }

  try {
    const result = await migrateMutation({ volumeId: source.id, targetVolumeId: target.id })
    toast.add({
      title: `已将 ${result.migrated} 章从「${volumeDisplayTitle(source)}」迁移到「${volumeDisplayTitle(target)}」`,
      color: 'success'
    })
    migrateOpen.value = false
  } catch (error) {
    toast.add({
      title: '迁移章节失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

/** cancelEdit。 */
function cancelEdit() {
  editingId.value = null
}

/** 保存edit。 */
async function saveEdit() {
  if (!editingId.value) {
    return
  }
  const isNew = editingId.value === NEW_VOLUME_ID
  const current = isNew
    ? undefined
    : props.volumes.find(volume => volume.id === editingId.value)
  if (!isNew && !current) {
    cancelEdit()
    return
  }

  const title = editForm.title.trim()
  const volume: Volume = {
    id: current?.id ?? nextVolumeId(),
    title,
    description: editForm.description.trim() || null,
    status: editForm.status,
    sortOrder: current?.sortOrder ?? nextSortOrder(props.volumes)
  }
  const next = current
    ? props.volumes.map(item => item.id === volume.id ? volume : item)
    : [...props.volumes, volume]
  if (await persistVolumes(next, current ? `已更新卷「${title}」` : `已添加卷「${title}」`)) {
    cancelEdit()
  }
}

/** 删除分卷。
 * @param volume - 分卷
 */
async function deleteVolume(volume: Volume) {
  if (saving.value || editingId.value || volumeDeleteDisabled(volume)) {
    return
  }
  const next = props.volumes.filter(item => item.id !== volume.id)
  await persistVolumes(next, `已删除卷「${volume.title}」`)
}

/** 处理drag Start。
 * @param index - 索引
 * @param event - 事件
 */
function dragStart(index: number, event: Event) {
  if (saving.value || editingId.value) {
    return
  }
  dragIndex.value = index
  dragOverIndex.value = index
  const dataTransfer = (event as DragEvent).dataTransfer
  if (dataTransfer) {
    dataTransfer.effectAllowed = 'move'
    dataTransfer.setData('text/plain', String(index))
  }
}

/** 处理drag Over。
 * @param index - 索引
 */
function dragOver(index: number) {
  if (dragIndex.value !== null) {
    dragOverIndex.value = index
  }
}

/** dragEnd。 */
function dragEnd() {
  dragIndex.value = null
  dragOverIndex.value = null
}

/** 处理drop 分卷。
 * @param index - 索引
 */
async function dropVolume(index: number) {
  const from = dragIndex.value
  dragEnd()
  if (from === null || from === index || saving.value || editingId.value) {
    return
  }

  const source = props.volumes[from]
  const target = props.volumes[index]
  if (!source || !target) {
    return
  }
  const position = from < index ? 'after' : 'before'
  try {
    await reorderVolumesMutation({
      volumeId: source.id,
      targetVolumeId: target.id,
      position
    })
    toast.add({ title: '卷顺序已更新', color: 'success' })
  } catch (error) {
    toast.add({
      title: '调整卷顺序失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}
</script>

<template>
  <section class="space-y-4 border-t border-default pt-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h2 class="font-serif text-xl font-semibold text-highlighted">
          卷
        </h2>
        <span class="text-xs text-dimmed">{{ displayVolumes.length }} 卷</span>
      </div>
      <UButton
        icon="i-lucide-plus"
        label="添加卷"
        color="neutral"
        variant="outline"
        size="sm"
        :disabled="saving || editingId !== null"
        @click="startAdd"
      />
    </div>

    <ul
      v-if="displayVolumes.length"
      class="divide-y divide-default border-y border-default"
    >
      <li
        v-for="(volume, index) in displayVolumes"
        :key="volume.id"
        class="flex items-start gap-2 py-3 transition"
        :class="{
          'bg-elevated/50': dragOverIndex === index && dragIndex !== null && dragIndex !== index,
          'opacity-50': dragIndex === index
        }"
        @dragover.prevent="dragOver(index)"
        @drop.prevent="dropVolume(index)"
      >
        <button
          type="button"
          draggable="true"
          class="mt-0.5 inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-dimmed transition hover:bg-elevated hover:text-highlighted active:cursor-grabbing disabled:cursor-not-allowed"
          :disabled="saving || editingId !== null"
          aria-label="拖动调整卷顺序"
          title="拖动调整顺序"
          @dragstart="dragStart(index, $event)"
          @dragend="dragEnd"
        >
          <UIcon
            name="i-lucide-grip-vertical"
            class="size-4"
          />
        </button>

        <span
          v-if="editingId !== volume.id"
          class="mt-0.5 shrink-0 text-xs text-dimmed"
        >
          {{ formatVolumeNumber(index) }}
        </span>

        <UForm
          v-if="editingId === volume.id"
          :schema="volumeSchema"
          :state="editForm"
          class="min-w-0 flex-1 space-y-3"
          @submit="saveEdit"
        >
          <div class="flex flex-wrap items-center gap-2">
            <UFormField
              label="标题"
              name="title"
              class="min-w-64 flex-1"
            >
              <div class="flex min-w-0 items-center gap-2">
                <span class="shrink-0 text-xs text-dimmed">{{ formatVolumeNumber(index) }}</span>
                <UInput
                  v-model="editForm.title"
                  size="sm"
                  placeholder="卷名"
                  class="min-w-0 flex-1"
                  autofocus
                  @keydown.esc.prevent="cancelEdit"
                />
              </div>
            </UFormField>
            <UFormField
              label="状态"
              name="status"
            >
              <USelect
                v-model="editForm.status"
                :items="statusItems"
                size="sm"
              />
            </UFormField>
            <UBadge
              v-if="volumeChapterCount(volume)"
              color="neutral"
              variant="subtle"
              size="xs"
              class="shrink-0"
            >
              {{ volumeChapterCount(volume) }} 章
            </UBadge>
            <UButton
              type="submit"
              icon="i-lucide-check"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="saving"
              :aria-label="editingId === NEW_VOLUME_ID ? '保存新卷' : `保存卷 ${volume.title}`"
              title="保存"
            />
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="saving"
              aria-label="取消编辑卷"
              title="取消"
              @click="cancelEdit"
            />
          </div>
          <UFormField
            label="卷说明"
            name="description"
          >
            <UTextarea
              v-model="editForm.description"
              :rows="2"
              placeholder="这一卷想讲什么？"
              class="w-full"
            />
          </UFormField>
        </UForm>

        <template v-else>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="break-words text-sm text-highlighted">{{ volume.title }}</span>
              <UBadge
                :color="VOLUME_STATUS_META[volume.status].color"
                variant="subtle"
                size="xs"
              >
                {{ VOLUME_STATUS_META[volume.status].label }}
              </UBadge>
            </div>
            <p
              v-if="volume.description"
              class="mt-1 whitespace-pre-line text-xs leading-5 text-muted"
            >
              {{ volume.description }}
            </p>
            <p
              v-else
              class="mt-1 text-xs text-dimmed"
            >
              暂无说明
            </p>
          </div>

          <span class="mt-0.5 shrink-0 text-xs text-dimmed">{{ volumeChapterCount(volume) }} 章</span>
          <UButton
            v-if="volumeChapterCount(volume)"
            icon="i-lucide-route"
            color="neutral"
            variant="ghost"
            size="xs"
            class="mt-0.5 shrink-0"
            :disabled="saving || editingId !== null || volumes.length < 2"
            :aria-label="`迁移卷 ${volume.title} 的章节`"
            :title="volumes.length < 2 ? '至少需要两个卷才能迁移章节' : '迁移章节'"
            @click="openMigrate(volume)"
          />
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            size="xs"
            class="mt-0.5 shrink-0"
            :disabled="saving || editingId !== null"
            :aria-label="`编辑卷 ${volume.title}`"
            title="编辑卷"
            @click="startEdit(volume)"
          />
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            size="xs"
            class="mt-0.5 shrink-0"
            :disabled="saving || editingId !== null || volumeDeleteDisabled(volume)"
            :aria-label="`删除卷 ${volume.title}`"
            :title="volumeDeleteTitle(volume)"
            @click="deleteVolume(volume)"
          />
        </template>
      </li>
    </ul>
    <p
      v-else
      class="text-sm text-muted"
    >
      暂无卷
    </p>

    <UModal
      v-model:open="migrateOpen"
      title="迁移章节"
    >
      <template #body>
        <UForm
          v-if="migratingVolume"
          id="volume-migrate-form"
          :schema="migrateSchema"
          :state="migrateForm"
          class="space-y-4"
          @submit="migrateChapters"
        >
          <p class="text-sm leading-6 text-muted">
            将「{{ volumeDisplayTitle(migratingVolume) }}」下的 {{ migratingChapterCount }} 章迁移到其他卷。迁移后该卷才能删除。
          </p>
          <UFormField
            label="目标卷"
            name="targetVolumeId"
          >
            <USelect
              v-model="migrateForm.targetVolumeId"
              :items="migrateTargetItems"
              placeholder="选择目标卷"
              class="w-full"
            />
          </UFormField>
        </UForm>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            :disabled="saving"
            @click="migrateOpen = false"
          />
          <UButton
            type="submit"
            form="volume-migrate-form"
            icon="i-lucide-route"
            label="迁移"
            :loading="migrating"
            :disabled="saving"
          />
        </div>
      </template>
    </UModal>
  </section>
</template>
