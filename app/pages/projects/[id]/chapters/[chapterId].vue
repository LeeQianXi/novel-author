<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import type { Chapter } from '~/types/studio'
import { useChapterQuery, useNovelQuery } from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { clearChapterPageCache } from '~/utils/chapterCache'
import { countWords, formatVolumeTitle } from '~/utils/studio'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const chapterId = computed(() => String(route.params.chapterId))
const chapterQuery = useChapterQuery(chapterId)
await Promise.all([
  novelQuery.refresh(),
  chapterQuery.refresh().catch(() => undefined)
])
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)
const chapter = computed(() => chapterQuery.data.value ?? null)

function volumeLabel(title: string) {
  const volumes = project.value?.volumes ?? []
  const index = volumes.findIndex(volume => volume.title === title)
  return index >= 0 ? formatVolumeTitle(index, title) : title
}

useHead({
  title: () => chapter.value ? `${chapter.value.title} · 章节写作` : '章节写作'
})

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>()
const saveStatus = ref<'saved' | 'pending' | 'saving' | 'error'>('saved')

const saveStatusMeta = computed(() => {
  switch (saveStatus.value) {
    case 'pending':
      return { label: '待保存', dot: 'bg-info' }
    case 'saving':
      return { label: '保存中…', dot: 'bg-info' }
    case 'error':
      return { label: '保存失败', dot: 'bg-error' }
    default:
      return { label: '已保存', dot: 'bg-success' }
  }
})

async function saveChapter(id: string) {
  const target = chapter.value
  if (!target || target.id !== id) {
    return
  }
  saveStatus.value = 'saving'
  try {
    await $fetch(`/api/chapters/${id}`, {
      method: 'PATCH',
      body: {
        title: target.title,
        content: target.content
      }
    })
    await clearChapterPageCache(projectId.value)
    saveStatus.value = saveTimers.size ? 'pending' : 'saved'
  } catch (error) {
    saveStatus.value = 'error'
    toast.add({
      title: '章节保存失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

function scheduleChapterSave(id: string) {
  saveStatus.value = 'pending'
  const timer = saveTimers.get(id)
  if (timer) {
    clearTimeout(timer)
  }
  saveTimers.set(id, setTimeout(() => {
    saveTimers.delete(id)
    void saveChapter(id)
  }, 500))
}

async function flushChapterSaves() {
  const pending = [...saveTimers.entries()]
  saveTimers.clear()
  await Promise.all(pending.map(async ([id, timer]) => {
    clearTimeout(timer)
    await saveChapter(id)
  }))
}

onBeforeUnmount(() => {
  void flushChapterSaves()
})

onBeforeRouteLeave(async () => {
  await flushChapterSaves()
})

onBeforeRouteUpdate(async () => {
  await flushChapterSaves()
  saveStatus.value = 'saved'
})

watch(chapterId, async () => {
  await chapterQuery.refresh().catch(() => undefined)
})

const title = computed({
  get: () => chapter.value?.title ?? '',
  set: (value: string) => {
    if (!chapter.value) {
      return
    }
    updateChapterInCache(chapter.value.id, { title: value, updatedAt: '刚刚' })
    scheduleChapterSave(chapter.value.id)
  }
})

const content = computed({
  get: () => chapter.value?.content ?? '',
  set: (value: string) => {
    if (!chapter.value) {
      return
    }
    updateChapterInCache(chapter.value.id, {
      content: value,
      words: countWords(value),
      updatedAt: '刚刚'
    })
    scheduleChapterSave(chapter.value.id)
  }
})

function updateChapterInCache(id: string, patch: Partial<Chapter>) {
  queryCache.setQueryData<Chapter | undefined>(queryKeys.chapter(id), (current) => {
    return current ? { ...current, ...patch } : current
  })
}

const contextOpen = ref(false)

async function submit() {
  if (!chapter.value) {
    return
  }
  if (!chapter.value.content.trim()) {
    toast.add({
      title: '正文还是空的',
      color: 'warning'
    })
    return
  }
  await flushChapterSaves()
  await $fetch(`/api/chapters/${chapter.value.id}/submit`, { method: 'POST' })
  updateChapterInCache(chapter.value.id, { status: 'review', updatedAt: '刚刚' })
  await clearChapterPageCache(projectId.value)
  toast.add({
    title: '已标记为待审',
    color: 'success'
  })
}

function generate() {
  toast.add({
    title: '生成草稿尚未接入',
    color: 'info'
  })
}
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="editor-panel"
    :ui="{ body: 'p-0 sm:p-0' }"
  >
    <template #header>
      <UDashboardNavbar title="章节写作">
        <template #leading>
          <UButton
            icon="i-lucide-arrow-left"
            label="目录"
            color="neutral"
            variant="ghost"
            size="sm"
            :to="`/projects/${projectId}/chapters`"
            aria-label="返回章节目录"
          />
        </template>
        <template #right>
          <UBadge
            color="neutral"
            variant="subtle"
            size="sm"
            class="hidden md:inline-flex"
          >
            演示数据
          </UBadge>
          <UButton
            icon="i-lucide-layers"
            color="neutral"
            variant="ghost"
            size="sm"
            label="上下文 / 校验"
            class="hidden sm:inline-flex xl:hidden"
            @click="contextOpen = true"
          />
          <UButton
            icon="i-lucide-layers"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="上下文与校验"
            class="sm:hidden xl:hidden"
            @click="contextOpen = true"
          />
          <UButton
            icon="i-lucide-send"
            size="sm"
            label="提交修订"
            :disabled="!chapter || chapter.status === 'planned'"
            @click="submit"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col">
        <div class="flex min-h-0 flex-1">
          <section class="relative min-w-0 flex-1 overflow-y-auto">
            <div
              v-if="chapter"
              class="mx-auto max-w-3xl px-6 pb-16 pt-10 sm:px-10 lg:pt-14"
            >
              <div class="flex flex-wrap items-center gap-2 text-[11px] tracking-[0.18em] text-dimmed">
                <span>{{ volumeLabel(chapter.volume) }}</span>
                <ChapterStatusBadge :status="chapter.status" />
              </div>

              <UInput
                v-model="title"
                variant="none"
                size="xl"
                placeholder="章节标题"
                :ui="{ base: 'px-0 font-serif text-2xl font-semibold text-highlighted sm:text-3xl' }"
              />

              <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-default pb-4 text-xs text-dimmed">
                <span>{{ countWords(chapter.content) }} 字</span>
                <span>最后编辑 {{ chapter.updatedAt }}</span>
              </div>

              <UTextarea
                v-model="content"
                variant="none"
                :rows="20"
                autoresize
                :maxrows="200"
                placeholder="从这里开始写下第一句……"
                :ui="{ base: 'px-0 py-6 font-serif text-base leading-8 text-default sm:text-[17px]' }"
                class="w-full"
              />
            </div>

            <div
              v-else
              class="grid h-full place-items-center px-6 text-center"
            >
              <UEmpty
                icon="i-lucide-file-x"
                title="章节不存在"
                variant="naked"
              >
                <template #actions>
                  <UButton
                    icon="i-lucide-arrow-left"
                    label="返回章节目录"
                    :to="`/projects/${projectId}/chapters`"
                  />
                </template>
              </UEmpty>
            </div>
          </section>

          <aside class="hidden w-80 shrink-0 overflow-y-auto border-l border-default xl:block">
            <div class="p-4">
              <div class="mb-3 flex items-center justify-between">
                <p class="text-sm font-semibold text-highlighted">
                  上下文与校验
                </p>
                <UBadge
                  color="neutral"
                  variant="subtle"
                  size="xs"
                >
                  演示
                </UBadge>
              </div>
              <ChapterInsightsPanel />
            </div>
          </aside>
        </div>

        <div class="flex h-10 shrink-0 items-center justify-between gap-3 border-t border-default px-3 text-[11px] text-dimmed sm:px-4">
          <div class="flex min-w-0 items-center gap-3">
            <span
              v-if="project"
              class="hidden truncate sm:inline"
            >{{ project.title }}</span>
            <span
              v-if="chapter"
              class="truncate"
            >{{ volumeLabel(chapter.volume) }}</span>
          </div>
          <div class="flex shrink-0 items-center gap-3">
            <span class="hidden items-center gap-1.5 sm:flex">
              <span
                class="size-1.5 rounded-full"
                :class="saveStatusMeta.dot"
              />
              {{ saveStatusMeta.label }}
            </span>
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-sparkles"
              label="生成草稿"
              :disabled="!chapter"
              @click="generate"
            />
          </div>
        </div>

        <USlideover
          v-model:open="contextOpen"
          title="上下文与校验"
        >
          <template #body>
            <ChapterInsightsPanel />
          </template>
        </USlideover>
      </div>
    </template>
  </UDashboardPanel>
</template>
