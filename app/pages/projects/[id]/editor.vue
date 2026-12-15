<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { onBeforeRouteLeave } from 'vue-router'
import type { Chapter } from '~/types/studio'
import { useNovelChaptersQuery, useNovelQuery } from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { countWords, formatVolumeTitle } from '~/utils/studio'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const chaptersQuery = useNovelChaptersQuery(projectId)
await Promise.all([novelQuery.refresh(), chaptersQuery.refresh()])
const { data: chapterList } = chaptersQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)
const chapters = computed(() => chapterList.value ?? [])

function volumeLabel(title: string) {
  const volumes = project.value?.volumes ?? []
  const index = volumes.findIndex(volume => volume.title === title)
  return index >= 0 ? formatVolumeTitle(index, title) : title
}

const selectedId = ref(typeof route.query.chapter === 'string' ? route.query.chapter : '')

const chapter = computed(() => {
  const list = chapters.value
  const found = list.find(item => item.id === selectedId.value)
  if (found) {
    return found
  }
  return list.find(item => item.status === 'draft')
    ?? list.find(item => item.status === 'review')
    ?? [...list].reverse().find(item => item.status === 'canon')
    ?? list[0]
    ?? null
})

useHead({ title: () => chapter.value ? chapter.value.title : '章节写作' })

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>()

async function saveChapter(chapterId: string) {
  const target = chapters.value.find(item => item.id === chapterId)
  if (!target) {
    return
  }
  try {
    await $fetch(`/api/chapters/${chapterId}`, {
      method: 'PATCH',
      body: {
        title: target.title,
        content: target.content
      }
    })
  } catch (error) {
    console.error('章节保存失败', error)
  }
}

function scheduleChapterSave(chapterId: string) {
  const timer = saveTimers.get(chapterId)
  if (timer) {
    clearTimeout(timer)
  }
  saveTimers.set(chapterId, setTimeout(() => {
    saveTimers.delete(chapterId)
    void saveChapter(chapterId)
  }, 500))
}

async function flushChapterSaves() {
  const pending = [...saveTimers.entries()]
  saveTimers.clear()
  await Promise.all(pending.map(async ([chapterId, timer]) => {
    clearTimeout(timer)
    await saveChapter(chapterId)
  }))
}

onBeforeUnmount(() => {
  void flushChapterSaves()
})

onBeforeRouteLeave(async () => {
  await flushChapterSaves()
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

function updateChapterInCache(chapterId: string, patch: Partial<Chapter>) {
  queryCache.setQueryData<Chapter[]>(queryKeys.chapters(projectId.value), chapters => (chapters ?? []).map(item => item.id === chapterId
    ? { ...item, ...patch }
    : item))
}

const chapterDrawerOpen = ref(false)
const contextOpen = ref(false)

watch(() => route.query.chapter, (value) => {
  if (typeof value === 'string' && chapters.value.some(item => item.id === value)) {
    selectedId.value = value
  }
})

function selectChapter(id: string) {
  selectedId.value = id
  chapterDrawerOpen.value = false
  router.replace({ path: route.path, query: { chapter: id } })
}

async function addChapter() {
  await flushChapterSaves()
  const created = await $fetch<Chapter>(`/api/novels/${projectId.value}/chapters`, { method: 'POST' })
  await Promise.all([
    queryCache.invalidateQueries({ key: queryKeys.chapters(projectId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.novel(projectId.value), exact: true }),
    queryCache.invalidateQueries({ key: queryKeys.dashboard() })
  ])
  selectChapter(created.id)
}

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
  await queryCache.invalidateQueries({ key: queryKeys.chapters(projectId.value) })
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
    id="editor-panel"
    :ui="{ body: 'p-0 sm:p-0' }"
  >
    <template #header>
      <UDashboardNavbar
        title="章节写作"
        class="lg:hidden"
      />
    </template>
    <template #body>
      <div class="flex h-[calc(100dvh-3.5rem)] flex-col lg:h-dvh">
        <div class="flex h-12 shrink-0 items-center gap-2 border-b border-default px-3 sm:px-4">
          <UButton
            class="lg:hidden"
            icon="i-lucide-list"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="章节目录"
            @click="chapterDrawerOpen = true"
          />

          <div class="flex min-w-0 items-center gap-2">
            <span
              v-if="chapter"
              class="hidden truncate text-xs text-dimmed sm:inline"
            >
              {{ volumeLabel(chapter.volume) }}
            </span>
            <ChapterStatusBadge
              v-if="chapter"
              :status="chapter.status"
            />
          </div>

          <div class="ml-auto flex items-center gap-1.5">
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
          </div>
        </div>

        <div class="flex min-h-0 flex-1">
          <aside class="hidden w-60 shrink-0 border-r border-default lg:block">
            <EditorChapterList
              :chapters="chapters"
              :selected-id="chapter?.id"
              :volumes="project?.volumes ?? []"
              @select="selectChapter"
              @create="addChapter"
            />
          </aside>

          <section class="relative min-w-0 flex-1 overflow-y-auto">
            <div
              v-if="chapter"
              class="mx-auto max-w-3xl px-6 pb-16 pt-10 sm:px-10 lg:pt-14"
            >
              <p class="text-[11px] tracking-[0.18em] text-dimmed">
                {{ volumeLabel(chapter.volume) }} · 草稿
              </p>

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
                <span>纯文本 · TipTap 富文本将在后续接入</span>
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
              class="flex h-full flex-col items-center justify-center px-6 text-center"
            >
              <div class="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                <UIcon
                  name="i-lucide-feather"
                  class="size-6"
                />
              </div>
              <p class="mt-4 font-serif text-lg font-semibold text-highlighted">
                还没有章节
              </p>
              <UButton
                class="mt-5"
                icon="i-lucide-plus"
                label="新建第一章"
                @click="addChapter"
              />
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
              <span class="size-1.5 rounded-full bg-success" />
              草稿已更新 · 仅当前会话
            </span>
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-sparkles"
              label="生成草稿"
              @click="generate"
            />
          </div>
        </div>

        <USlideover
          v-model:open="chapterDrawerOpen"
          side="left"
          title="章节目录"
        >
          <template #body>
            <EditorChapterList
              :chapters="chapters"
              :selected-id="chapter?.id"
              :volumes="project?.volumes ?? []"
              @select="selectChapter"
              @create="addChapter"
            />
          </template>
        </USlideover>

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
