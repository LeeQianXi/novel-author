<!-- 编辑章节正文和关联资料。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import type { Chapter, SaveStatus } from '~/types/studio'
import { useChapterQuery, useNovelQuery } from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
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

/** 处理分卷 显示名称。
 * @param title - 标题
 */
function volumeLabel(title: string) {
  const volumes = project.value?.volumes ?? []
  const index = volumes.findIndex(volume => volume.title === title)
  return index >= 0 ? formatVolumeTitle(index, title) : title
}

useHead({
  title: () => chapter.value ? `${chapter.value.title} · 章节写作` : '章节写作'
})

const pendingChapterId = ref<string | null>(null)
const hasPendingSave = ref(false)
const saveStatus = ref<SaveStatus>('saved')

const saveStatusMeta = computed<{ label: string, tone: SaveStatus }>(() => {
  switch (saveStatus.value) {
    case 'pending':
      return { label: '待保存', tone: 'pending' }
    case 'saving':
      return { label: '保存中…', tone: 'saving' }
    case 'error':
      return { label: '保存失败', tone: 'error' }
    default:
      return { label: '已保存', tone: 'saved' }
  }
})

const { mutateAsync: saveChapterMutation } = useMutation({
  mutation: (input: { id: string, title: string, summary: string, content: string }) => $fetch(`/api/chapters/${input.id}`, {
    method: 'PATCH',
    body: {
      title: input.title,
      summary: input.summary,
      content: input.content
    }
  }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.chapterPages(projectId.value) })
})

const { mutateAsync: submitChapterMutation } = useMutation({
  mutation: (id: string) => $fetch(`/api/chapters/${id}/submit`, { method: 'POST' }),
  onSuccess: () => queryCache.invalidateQueries({ key: queryKeys.chapterPages(projectId.value) })
})

/** 保存章节。
 * @param id - ID
 */
async function saveChapter(id: string) {
  const target = chapter.value
  if (!target || target.id !== id) {
    return
  }
  saveStatus.value = 'saving'
  try {
    await saveChapterMutation({
      id,
      title: target.title,
      summary: target.summary,
      content: target.content
    })
    saveStatus.value = hasPendingSave.value ? 'pending' : 'saved'
  } catch (error) {
    saveStatus.value = 'error'
    toast.add({
      title: '章节保存失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

const debouncedSave = useDebounceFn(() => {
  if (!hasPendingSave.value || !pendingChapterId.value) {
    return
  }
  const id = pendingChapterId.value
  hasPendingSave.value = false
  void saveChapter(id)
}, 500)

/** 安排章节 Save。
 * @param id - ID
 */
function scheduleChapterSave(id: string) {
  saveStatus.value = 'pending'
  pendingChapterId.value = id
  hasPendingSave.value = true
  debouncedSave()
}

/** flush章节Saves。 */
async function flushChapterSaves() {
  if (!hasPendingSave.value || !pendingChapterId.value) {
    return
  }
  const id = pendingChapterId.value
  hasPendingSave.value = false
  await saveChapter(id)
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

const summary = computed({
  get: () => chapter.value?.summary ?? '',
  set: (value: string) => {
    if (!chapter.value) {
      return
    }
    updateChapterInCache(chapter.value.id, { summary: value, updatedAt: '刚刚' })
    scheduleChapterSave(chapter.value.id)
  }
})

/** 更新章节 In Cache。
 * @param id - ID
 * @param patch - 更新内容
 */
function updateChapterInCache(id: string, patch: Partial<Chapter>) {
  queryCache.setQueryData<Chapter | undefined>(queryKeys.chapter(id), (current) => {
    return current ? { ...current, ...patch } : current
  })
}

const contextOpen = ref(false)

/** submit。 */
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
  await submitChapterMutation(chapter.value.id)
  updateChapterInCache(chapter.value.id, { status: 'review', updatedAt: '刚刚' })
  toast.add({
    title: '已标记为待审',
    color: 'success'
  })
}

/** generate。 */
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
    :ui="{ body: 'editor-panel__body' }"
  >
    <template #header>
      <UDashboardNavbar title="章节写作">
        <template #leading>
          <UDashboardSidebarCollapse />
          <UButton
            icon="i-lucide-arrow-left"
            label="目录"
            color="neutral"
            variant="ghost"
            size="sm"
            :to="`/novels/${projectId}/chapters`"
            aria-label="返回章节目录"
          />
        </template>
        <template #right>
          <UButton
            icon="i-lucide-layers"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="关联与校验"
            class="editor__context-button"
            @click="contextOpen = true"
          >
            <span class="editor__context-label">关联 / 校验</span>
          </UButton>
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
      <div class="editor">
        <div class="editor__main">
          <section class="editor__canvas">
            <div
              v-if="chapter"
              class="editor__sheet"
            >
              <div class="editor__meta">
                <span>{{ volumeLabel(chapter.volume) }}</span>
                <ChapterStatusBadge :status="chapter.status" />
              </div>

              <UInput
                v-model="title"
                variant="none"
                size="xl"
                placeholder="章节标题"
                class="editor__title"
                :ui="{ base: 'editor-title-input' }"
              />

              <UTextarea
                v-model="summary"
                variant="none"
                :rows="2"
                autoresize
                :maxrows="5"
                placeholder="填写章节摘要……"
                class="editor__summary"
                :ui="{ base: 'editor-summary-input' }"
              />

              <div class="editor__stats">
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
                class="editor__content"
                :ui="{ base: 'editor-textarea' }"
              />
            </div>

            <div
              v-else
              class="editor__empty"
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
                    :to="`/novels/${projectId}/chapters`"
                  />
                </template>
              </UEmpty>
            </div>
          </section>

          <aside
            v-if="chapter"
            class="editor__aside"
          >
            <div class="editor__aside-inner">
              <div class="editor__aside-head">
                <p class="editor__aside-title">
                  关联与校验
                </p>
              </div>
              <ChapterRelationsPanel
                :chapter-id="chapterId"
                :project-id="projectId"
              />
            </div>
          </aside>
        </div>

        <footer class="editor__statusbar">
          <div class="editor__context">
            <span
              v-if="project"
              class="editor__project"
            >{{ project.title }}</span>
            <span
              v-if="chapter"
              class="editor__volume"
            >{{ volumeLabel(chapter.volume) }}</span>
          </div>
          <div class="editor__actions">
            <span class="editor__save">
              <span
                class="editor__save-dot"
                :class="`editor__save-dot--${saveStatusMeta.tone}`"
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
        </footer>

        <USlideover
          v-model:open="contextOpen"
          title="关联与校验"
        >
          <template #body>
            <ChapterRelationsPanel
              v-if="chapter"
              :chapter-id="chapterId"
              :project-id="projectId"
            />
          </template>
        </USlideover>
      </div>
    </template>
  </UDashboardPanel>
</template>

<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  height: calc(100dvh - 3.5rem);
  min-height: 0;
}

.editor__main {
  display: flex;
  flex: 1;
  min-height: 0;
}

.editor__canvas {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  background-color: var(--editor-paper);
  scrollbar-gutter: stable;
}

.editor__sheet {
  width: 100%;
  max-width: 46rem;
  margin: 0 auto;
  padding: 3.25rem 2rem 4rem;
}

@media (min-width: 640px) {
  .editor__sheet {
    padding: 3.5rem 3rem 4.5rem;
  }
}

.editor__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.7rem;
  letter-spacing: 0.16em;
  color: var(--ui-text-dimmed);
}

.editor__title {
  width: 100%;
  margin-top: 0.75rem;
}

:deep(.editor-title-input) {
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
  font-family: var(--font-serif);
  font-size: 1.85rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ui-text-highlighted);
}

@media (min-width: 640px) {
  :deep(.editor-title-input) {
    font-size: 2.15rem;
  }
}

:deep(.editor-title-input::placeholder) {
  color: var(--ui-text-dimmed);
}

.editor__summary {
  width: 100%;
}

:deep(.editor-summary-input) {
  width: 100%;
  padding: 0.75rem 0;
  border: 0;
  background: transparent;
  box-shadow: none;
  resize: none;
  font-size: 0.9rem;
  line-height: 1.75;
  color: var(--ui-text-muted);
}

:deep(.editor-summary-input::placeholder) {
  color: var(--ui-text-dimmed);
}

.editor__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--ui-border-muted);
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

.editor__content {
  width: 100%;
  margin-top: 0.5rem;
}

:deep(.editor-textarea) {
  width: 100%;
  padding: 1.25rem 0 2rem;
  border: 0;
  background: transparent;
  box-shadow: none;
  resize: none;
  font-family: var(--font-serif);
  font-size: 1.05rem;
  line-height: 2;
  letter-spacing: 0.01em;
  color: var(--ui-text);
}

:deep(.editor-textarea::placeholder) {
  color: var(--ui-text-dimmed);
}

.editor__empty {
  display: grid;
  height: 100%;
  padding: 1.5rem;
  place-items: center;
  text-align: center;
}

.editor__aside {
  display: none;
}

@media (min-width: 1280px) {
  .editor__aside {
    display: block;
    flex-shrink: 0;
    width: 20rem;
    overflow-y: auto;
    border-left: 1px solid var(--ui-border);
    background-color: var(--ui-bg);
    scrollbar-gutter: stable;
  }
}

.editor__aside-inner {
  padding: 1rem;
}

.editor__aside-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.editor__aside-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.editor__statusbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  height: 2.5rem;
  padding: 0 0.75rem;
  border-top: 1px solid var(--ui-border);
  background-color: var(--ui-bg-muted);
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

@media (min-width: 640px) {
  .editor__statusbar {
    padding: 0 1rem;
  }
}

.editor__context {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 0.75rem;
}

.editor__project {
  display: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (min-width: 640px) {
  .editor__project {
    display: inline;
  }
}

.editor__volume {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.75rem;
}

.editor__save {
  display: none;
  align-items: center;
  gap: 0.4rem;
}

@media (min-width: 640px) {
  .editor__save {
    display: inline-flex;
  }
}

.editor__save-dot {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 999px;
  background-color: var(--ui-success);
}

.editor__save-dot--pending,
.editor__save-dot--saving {
  background-color: var(--ui-info);
}

.editor__save-dot--error {
  background-color: var(--ui-error);
}

.editor__context-button {
  display: inline-flex;
}

@media (min-width: 1280px) {
  .editor__context-button {
    display: none;
  }
}

.editor__context-label {
  display: none;
}

@media (min-width: 640px) {
  .editor__context-label {
    display: inline;
  }
}
</style>
