<script setup lang="ts">
import type { ChapterPage, ChapterSummary, Volume } from '~/types/studio'
import { VOLUME_STATUS_META } from '~/utils/studio'
import {
  clearChapterPageCache,
  readChapterPageCache,
  writeChapterPageCache
} from '~/utils/chapterCache'

const props = defineProps<{
  projectId: string
  volume: Volume
  label: string
  total: number
  refreshToken: number
  layoutVersion: number
  readonly?: boolean
}>()

const emit = defineEmits<{
  move: [chapter: ChapterSummary]
  remove: [chapter: ChapterSummary]
  layoutChange: []
}>()

const PAGE_SIZE = 50
const ESTIMATE_ROW_HEIGHT = 80
const OVERSCAN_ROWS = 4

const toast = useToast()

const columns = computed(() => props.readonly
  ? [{ id: 'chapter', header: '章节' }]
  : [
      { id: 'chapter', header: '章节' },
      { id: 'actions', header: '操作' }
    ]
)

const expanded = ref(false)
const loaded = ref(false)
const loading = ref(false)
const loadError = ref('')
const loadedItems = ref<ChapterSummary[]>([])
const totalCount = ref(props.total)
const nextPage = ref(1)
const loadVersion = ref(0)
const sectionRef = ref<HTMLElement | null>(null)
const tableRef = ref<{ $el?: HTMLElement } | null>(null)
const scrollElement = ref<HTMLElement | null>(null)
const scrollMargin = ref(0)

const draggingChapterId = ref<string | null>(null)
const dragOverChapterId = ref<string | null>(null)
const reordering = ref(false)

const hasMore = computed(() => loadedItems.value.length < totalCount.value)

const virtualizeOptions = computed(() => ({
  estimateSize: ESTIMATE_ROW_HEIGHT,
  overscan: OVERSCAN_ROWS,
  onChange: handleVirtualizerChange,
  getScrollElement: () => scrollElement.value,
  scrollMargin: scrollMargin.value,
  initialOffset: () => scrollElement.value?.scrollTop ?? 0
}))

function updateScrollMargin() {
  const root = tableRef.value?.$el
  const scroll = scrollElement.value
  if (!root || !scroll) {
    return
  }
  scrollMargin.value = Math.max(
    0,
    Math.round(root.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop)
  )
}

async function notifyLayoutChange() {
  await nextTick()
  updateScrollMargin()
  emit('layoutChange')
}

function handleVirtualizerChange(instance: unknown) {
  if (loading.value || !hasMore.value) {
    return
  }
  const virtualizer = instance as { getVirtualItems: () => Array<{ index: number }> }
  const virtualItems = virtualizer.getVirtualItems()
  const last = virtualItems[virtualItems.length - 1]
  if (last && last.index >= loadedItems.value.length - 4) {
    void loadNextPage()
  }
}

watch(() => props.total, (total) => {
  totalCount.value = total
})

watch(() => props.layoutVersion, async () => {
  await nextTick()
  updateScrollMargin()
})

onMounted(() => {
  const scroll = sectionRef.value?.closest('[data-slot="body"]')
  if (scroll instanceof HTMLElement) {
    scrollElement.value = scroll
  }
  emit('layoutChange')
})

watch(() => props.refreshToken, async () => {
  resetLoaded()
  if (expanded.value && totalCount.value > 0) {
    await loadNextPage()
  }
})

function resetLoaded() {
  loadVersion.value += 1
  loaded.value = false
  loading.value = false
  loadError.value = ''
  loadedItems.value = []
  nextPage.value = 1
  if (expanded.value) {
    void notifyLayoutChange()
  }
}

async function loadNextPage() {
  if (loading.value || !hasMore.value) {
    return
  }
  const version = loadVersion.value
  const page = nextPage.value
  loading.value = true
  loadError.value = ''

  try {
    let data = await readChapterPageCache(props.projectId, props.volume.id, page, PAGE_SIZE)
    if (version !== loadVersion.value) {
      return
    }
    if (!data) {
      data = await $fetch<ChapterPage>(`/api/novels/${props.projectId}/chapters/page`, {
        query: {
          volumeId: props.volume.id,
          page,
          pageSize: PAGE_SIZE
        }
      })
      if (version !== loadVersion.value) {
        return
      }
      await writeChapterPageCache(props.projectId, props.volume.id, page, PAGE_SIZE, data)
    }

    if (version !== loadVersion.value) {
      return
    }
    const existing = new Set(loadedItems.value.map(chapter => chapter.id))
    const incoming = data.items.filter(chapter => !existing.has(chapter.id))
    loadedItems.value = [...loadedItems.value, ...incoming]
    totalCount.value = data.total
    nextPage.value = page + 1
    loaded.value = true
    void notifyLayoutChange()
  } catch (error) {
    if (version === loadVersion.value) {
      loadError.value = error instanceof Error ? error.message : '加载章节失败'
    }
  } finally {
    if (version === loadVersion.value) {
      loading.value = false
    }
  }
}

function toggleExpanded() {
  expanded.value = !expanded.value
  void notifyLayoutChange()
  if (expanded.value && !loaded.value && totalCount.value > 0) {
    void loadNextPage()
  }
}

function startChapterDrag(chapter: ChapterSummary, event: Event) {
  if (props.readonly || reordering.value) {
    return
  }
  draggingChapterId.value = chapter.id
  dragOverChapterId.value = chapter.id
  const dataTransfer = (event as DragEvent).dataTransfer
  if (dataTransfer) {
    dataTransfer.effectAllowed = 'move'
    dataTransfer.setData('text/plain', chapter.id)
  }
}

function dragOverChapter(chapter: ChapterSummary) {
  if (props.readonly || !draggingChapterId.value || draggingChapterId.value === chapter.id) {
    return
  }
  dragOverChapterId.value = chapter.id
}

function endChapterDrag() {
  draggingChapterId.value = null
  dragOverChapterId.value = null
}

async function dropOnChapter(target: ChapterSummary) {
  const sourceId = draggingChapterId.value
  endChapterDrag()
  if (props.readonly || !sourceId || sourceId === target.id || reordering.value) {
    return
  }
  const sourceIndex = loadedItems.value.findIndex(chapter => chapter.id === sourceId)
  const targetIndex = loadedItems.value.findIndex(chapter => chapter.id === target.id)
  if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
    return
  }

  const position = sourceIndex < targetIndex ? 'after' : 'before'
  const next = [...loadedItems.value]
  const [moved] = next.splice(sourceIndex, 1)
  if (!moved) {
    return
  }
  const targetAfterRemoval = next.findIndex(chapter => chapter.id === target.id)
  if (targetAfterRemoval === -1) {
    return
  }
  next.splice(position === 'after' ? targetAfterRemoval + 1 : targetAfterRemoval, 0, moved)

  reordering.value = true
  try {
    await $fetch(`/api/chapters/${sourceId}/order`, {
      method: 'POST',
      body: {
        targetChapterId: target.id,
        position
      }
    })
    loadedItems.value = next
    await clearChapterPageCache(props.projectId, props.volume.id)
    toast.add({ title: '章节顺序已更新', color: 'success' })
  } catch (error) {
    toast.add({
      title: '调整章节顺序失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    reordering.value = false
  }
}
</script>

<template>
  <section ref="sectionRef">
    <button
      type="button"
      class="sticky -top-4 z-10 flex w-full items-start gap-2 bg-default text-left sm:-top-6"
      :aria-expanded="expanded"
      @click="toggleExpanded"
    >
      <UIcon
        :name="expanded ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        class="mt-1 size-4 shrink-0 text-dimmed"
      />
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="font-serif text-base font-semibold text-highlighted">
            {{ label }}
          </h3>
          <UBadge
            :color="VOLUME_STATUS_META[volume.status].color"
            variant="subtle"
            size="xs"
          >
            {{ VOLUME_STATUS_META[volume.status].label }}
          </UBadge>
          <span class="text-xs text-dimmed">{{ totalCount }} 章</span>
        </div>
        <p
          v-if="volume.description"
          class="mt-1 max-w-3xl text-xs leading-5 text-muted"
        >
          {{ volume.description }}
        </p>
      </div>
    </button>

    <div
      v-if="expanded"
      class="ml-6 mt-3"
    >
      <p
        v-if="totalCount === 0"
        class="border-y border-default py-4 text-sm text-muted"
      >
        暂无章节
      </p>

      <template v-else>
        <UTable
          ref="tableRef"
          :data="loadedItems"
          :columns="columns"
          :virtualize="virtualizeOptions"
          class="border-y border-default"
          :ui="{
            th: 'px-2 py-2 text-xs',
            td: 'p-0 align-top whitespace-normal'
          }"
        >
          <template #chapter-cell="{ row }">
            <div
              class="flex items-start gap-2 px-2 py-2"
              @dragover.prevent="dragOverChapter(row.original)"
              @drop.prevent="dropOnChapter(row.original)"
            >
              <button
                v-if="!readonly"
                type="button"
                class="mt-0.5 inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-dimmed transition hover:bg-elevated hover:text-highlighted active:cursor-grabbing disabled:cursor-not-allowed"
                :draggable="!reordering && loadedItems.length > 1"
                :disabled="reordering || loadedItems.length < 2"
                aria-label="拖动调整章节顺序"
                title="拖动调整顺序"
                @dragstart="startChapterDrag(row.original, $event)"
                @dragend="endChapterDrag"
              >
                <UIcon
                  name="i-lucide-grip-vertical"
                  class="size-4"
                />
              </button>

              <NuxtLink
                :to="`/projects/${projectId}/chapters/${row.original.id}`"
                class="group min-w-0 flex-1"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <span class="truncate text-sm font-medium text-highlighted transition group-hover:text-primary">
                    {{ row.original.title }}
                  </span>
                  <ChapterStatusBadge :status="row.original.status" />
                </div>
                <p class="mt-1 line-clamp-2 whitespace-normal text-xs leading-5 text-muted">
                  {{ row.original.summary || '暂无摘要' }}
                </p>
                <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-dimmed">
                  <span>{{ row.original.words }} 字</span>
                  <span>最后编辑 {{ row.original.updatedAt }}</span>
                </div>
              </NuxtLink>
            </div>
          </template>

          <template #actions-cell="{ row }">
            <div
              class="flex items-start gap-1 px-2 py-2"
              @dragover.prevent="dragOverChapter(row.original)"
              @drop.prevent="dropOnChapter(row.original)"
            >
              <UButton
                icon="i-lucide-route"
                color="neutral"
                variant="ghost"
                size="xs"
                class="mt-0.5"
                :disabled="reordering"
                :aria-label="`移动章节 ${row.original.title}`"
                title="移动章节"
                @click="emit('move', row.original)"
              />
              <UButton
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                size="xs"
                class="mt-0.5"
                :disabled="reordering"
                :aria-label="`删除章节 ${row.original.title}`"
                title="删除章节"
                @click="emit('remove', row.original)"
              />
            </div>
          </template>

          <template #empty>
            <span class="text-sm text-muted">{{ loading ? '正在加载章节…' : loadError ? '加载失败' : '暂无章节' }}</span>
          </template>
        </UTable>

        <div class="mt-2 flex items-center justify-between gap-3 text-xs text-dimmed">
          <span>已加载 {{ loadedItems.length }} / {{ totalCount }} 章</span>
          <div class="flex items-center gap-2">
            <span v-if="loading && loadedItems.length">加载中…</span>
            <UButton
              v-if="loadError"
              color="neutral"
              variant="ghost"
              size="xs"
              label="重试加载"
              @click="loadNextPage"
            />
          </div>
        </div>
        <p
          v-if="loadError && !loadedItems.length"
          class="mt-1 text-xs text-error"
        >
          {{ loadError }}
        </p>
      </template>
    </div>
  </section>
</template>
