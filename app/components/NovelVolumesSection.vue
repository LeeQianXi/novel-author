<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Project, Volume, VolumeStatus } from '~/types/studio'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { formatVolumeNumber, formatVolumeTitle, VOLUME_STATUS_META } from '~/utils/studio'
import { clearChapterPageCache } from '~/utils/chapterCache'

const props = defineProps<{
  projectId: string
  volumes: Volume[]
  chapterCounts: Record<string, number>
}>()

const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const NEW_VOLUME_ID = '__new_volume__'

const saving = ref(false)
const editingId = ref<string | null>(null)
const migrateOpen = ref(false)
const migratingVolume = ref<Volume | null>(null)
const migrateTargetId = ref('')
const dragIndex = ref<number | null>(null)
const dragOverIndex = ref<number | null>(null)
const volumeKeySequence = ref(0)

const editForm = reactive<{
  title: string
  description: string
  status: VolumeStatus
}>({
  title: '',
  description: '',
  status: 'planned'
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
      status: 'planned'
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

function volumeChapterCount(volume: Volume) {
  return props.chapterCounts[volume.title] ?? 0
}

function volumeDeleteDisabled(volume: Volume) {
  return props.volumes.length === 1 || volumeChapterCount(volume) > 0
}

function volumeDeleteTitle(volume: Volume) {
  if (props.volumes.length === 1) {
    return '至少保留一个卷'
  }
  const count = volumeChapterCount(volume)
  return count > 0 ? `该卷仍有 ${count} 章，请先迁移章节` : '删除卷'
}

function volumeDisplayTitle(volume: Volume) {
  const index = props.volumes.findIndex(item => item.id === volume.id)
  return index >= 0 ? formatVolumeTitle(index, volume.title) : volume.title
}

function nextVolumeId() {
  while (true) {
    volumeKeySequence.value += 1
    const id = `volume-${Date.now()}-${volumeKeySequence.value}`
    if (!props.volumes.some(volume => volume.id === id)) {
      return id
    }
  }
}

async function persistVolumes(volumes: Volume[], success: string) {
  saving.value = true
  try {
    const updated = await $fetch<Project>(`/api/novels/${props.projectId}`, {
      method: 'PATCH',
      body: { volumes }
    })
    novelStore.upsert(updated)
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.novels() }),
      queryCache.invalidateQueries({ key: queryKeys.novel(props.projectId), exact: true }),
      queryCache.invalidateQueries({ key: queryKeys.chapters(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.chapterStats(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
    await clearChapterPageCache(props.projectId)
    toast.add({ title: success, color: 'success' })
    return true
  } catch (error) {
    toast.add({
      title: '保存卷设置失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
    return false
  } finally {
    saving.value = false
  }
}

function startEdit(volume: Volume) {
  if (saving.value || editingId.value) {
    return
  }
  editingId.value = volume.id
  editForm.title = volume.title
  editForm.description = volume.description ?? ''
  editForm.status = volume.status
}

function startAdd() {
  if (saving.value || editingId.value) {
    return
  }
  editingId.value = NEW_VOLUME_ID
  editForm.title = ''
  editForm.description = ''
  editForm.status = 'planned'
}

function openMigrate(volume: Volume) {
  if (saving.value || editingId.value || props.volumes.length < 2 || volumeChapterCount(volume) === 0) {
    return
  }
  migratingVolume.value = volume
  migrateTargetId.value = ''
  migrateOpen.value = true
}

async function migrateChapters() {
  if (!migratingVolume.value || !migrateTargetId.value) {
    toast.add({ title: '请选择目标卷', color: 'warning' })
    return
  }

  const source = migratingVolume.value
  const target = props.volumes.find(volume => volume.id === migrateTargetId.value)
  if (!target) {
    return
  }

  saving.value = true
  try {
    const result = await $fetch<{ migrated: number }>(`/api/volumes/${source.id}/migrate`, {
      method: 'POST',
      body: { targetVolumeId: target.id }
    })
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.chapters(props.projectId) }),
      queryCache.invalidateQueries({ key: queryKeys.chapterStats(props.projectId) })
    ])
    await clearChapterPageCache(props.projectId)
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
  } finally {
    saving.value = false
  }
}

function cancelEdit() {
  editingId.value = null
}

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
  if (!title) {
    toast.add({ title: '请填写卷名', color: 'warning' })
    return
  }
  if (!isNew && props.volumes.some(volume => volume.title === title && volume.id !== editingId.value)) {
    toast.add({ title: `卷名重复：${title}`, color: 'warning' })
    return
  }

  const volume: Volume = {
    id: current?.id ?? nextVolumeId(),
    title,
    description: editForm.description.trim() || null,
    status: editForm.status
  }
  const next = current
    ? props.volumes.map(item => item.id === volume.id ? volume : item)
    : [...props.volumes, volume]
  if (await persistVolumes(next, current ? `已更新卷「${title}」` : `已添加卷「${title}」`)) {
    cancelEdit()
  }
}

async function deleteVolume(volume: Volume) {
  if (saving.value || editingId.value || volumeDeleteDisabled(volume)) {
    return
  }
  const next = props.volumes.filter(item => item.id !== volume.id)
  await persistVolumes(next, `已删除卷「${volume.title}」`)
}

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

function dragOver(index: number) {
  if (dragIndex.value !== null) {
    dragOverIndex.value = index
  }
}

function dragEnd() {
  dragIndex.value = null
  dragOverIndex.value = null
}

async function dropVolume(index: number) {
  const from = dragIndex.value
  dragEnd()
  if (from === null || from === index || saving.value || editingId.value) {
    return
  }

  const order = [...props.volumes]
  const [moved] = order.splice(from, 1)
  if (!moved) {
    return
  }
  order.splice(index, 0, moved)
  await persistVolumes(order, '卷顺序已更新')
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

        <div
          v-if="editingId === volume.id"
          class="min-w-0 flex-1 space-y-3"
        >
          <div class="flex flex-wrap items-center gap-2">
            <UFormField
              label="标题"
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
                  @keydown.enter.prevent="saveEdit"
                  @keydown.esc.prevent="cancelEdit"
                />
              </div>
            </UFormField>
            <UFormField label="状态">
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
              icon="i-lucide-check"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="saving"
              :aria-label="editingId === NEW_VOLUME_ID ? '保存新卷' : `保存卷 ${volume.title}`"
              title="保存"
              @click="saveEdit"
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
          <UFormField label="卷说明">
            <UTextarea
              v-model="editForm.description"
              :rows="2"
              placeholder="这一卷想讲什么？"
              class="w-full"
            />
          </UFormField>
        </div>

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
        <div
          v-if="migratingVolume"
          class="space-y-4"
        >
          <p class="text-sm leading-6 text-muted">
            将「{{ volumeDisplayTitle(migratingVolume) }}」下的 {{ migratingChapterCount }} 章迁移到其他卷。迁移后该卷才能删除。
          </p>
          <UFormField label="目标卷">
            <USelect
              v-model="migrateTargetId"
              :items="migrateTargetItems"
              placeholder="选择目标卷"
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
            :disabled="saving"
            @click="migrateOpen = false"
          />
          <UButton
            icon="i-lucide-route"
            label="迁移"
            :disabled="!migrateTargetId"
            :loading="saving"
            @click="migrateChapters"
          />
        </div>
      </template>
    </UModal>
  </section>
</template>
