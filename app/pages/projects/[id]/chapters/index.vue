<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Chapter, ChapterSummary } from '~/types/studio'
import {
  useNovelChapterStatsQuery,
  useNovelQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { clearChapterPageCache } from '~/utils/chapterCache'
import { formatVolumeTitle } from '~/utils/studio'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const chapterStatsQuery = useNovelChapterStatsQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  chapterStatsQuery.refresh()
])
const { data: stats } = chapterStatsQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

const createOpen = ref(false)
const creating = ref(false)
const createForm = reactive({
  volumeId: '',
  title: ''
})

const moveOpen = ref(false)
const movingChapter = ref<ChapterSummary | null>(null)
const moveTargetId = ref('')
const moving = ref(false)

const deleteOpen = ref(false)
const deletingChapter = ref<ChapterSummary | null>(null)
const deleting = ref(false)

const refreshToken = ref(0)
const layoutVersion = ref(0)

const isBusy = computed(() => creating.value || moving.value || deleting.value)

const volumeSummaries = computed(() => {
  const counts = new Map(stats.value.volumes.map(item => [item.volumeId, item.count]))
  return (project.value?.volumes ?? []).map((volume, index) => ({
    volume,
    label: formatVolumeTitle(index, volume.title),
    count: counts.get(volume.id) ?? 0
  }))
})

const createVolumeItems = computed(() => (project.value?.volumes ?? [])
  .map((volume, index) => ({
    label: formatVolumeTitle(index, volume.title),
    value: volume.id
  })))

const moveTargetItems = computed(() => {
  const currentVolumeId = (project.value?.volumes ?? [])
    .find(volume => volume.title === movingChapter.value?.volume)?.id
  return (project.value?.volumes ?? [])
    .map((volume, index) => ({
      label: formatVolumeTitle(index, volume.title),
      value: volume.id
    }))
    .filter(item => item.value !== currentVolumeId)
})

function chapterPercent(count: number) {
  if (!stats.value.total) {
    return 0
  }
  return Math.round(count / stats.value.total * 100)
}

function handleLayoutChange() {
  layoutVersion.value += 1
}

async function refreshChapterData() {
  await clearChapterPageCache(projectId.value)
  await Promise.all([
    queryCache.invalidateQueries({ key: queryKeys.chapters(projectId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.chapterStats(projectId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.novel(projectId.value), exact: true }),
    queryCache.invalidateQueries({ key: queryKeys.dashboard() })
  ])
  refreshToken.value += 1
}

function openCreate() {
  if (isBusy.value) {
    return
  }
  const volumes = project.value?.volumes ?? []
  createForm.volumeId = volumes[volumes.length - 1]?.id ?? ''
  createForm.title = '未命名章节'
  createOpen.value = true
}

function openMove(chapter: ChapterSummary) {
  if (isBusy.value || (project.value?.volumes.length ?? 0) < 2) {
    return
  }
  movingChapter.value = chapter
  moveTargetId.value = ''
  moveOpen.value = true
}

function openDelete(chapter: ChapterSummary) {
  if (isBusy.value) {
    return
  }
  deletingChapter.value = chapter
  deleteOpen.value = true
}

async function createChapter() {
  if (!createForm.volumeId) {
    toast.add({ title: '请选择所属卷', color: 'warning' })
    return
  }
  const title = createForm.title.trim()
  if (!title) {
    toast.add({ title: '请填写章节标题', color: 'warning' })
    return
  }

  creating.value = true
  try {
    const chapter = await $fetch<Chapter>(`/api/novels/${projectId.value}/chapters`, {
      method: 'POST',
      body: {
        volumeId: createForm.volumeId,
        title
      }
    })
    await refreshChapterData()
    createOpen.value = false
    await navigateTo(`/projects/${projectId.value}/chapters/${chapter.id}`)
  } catch (error) {
    toast.add({
      title: '新建章节失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    creating.value = false
  }
}

async function moveChapter() {
  if (!movingChapter.value || !moveTargetId.value) {
    toast.add({ title: '请选择目标卷', color: 'warning' })
    return
  }

  moving.value = true
  try {
    await $fetch(`/api/chapters/${movingChapter.value.id}/move`, {
      method: 'POST',
      body: { targetVolumeId: moveTargetId.value }
    })
    await refreshChapterData()
    toast.add({
      title: `已移动章节「${movingChapter.value.title}」`,
      color: 'success'
    })
    moveOpen.value = false
  } catch (error) {
    toast.add({
      title: '移动章节失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    moving.value = false
  }
}

async function deleteChapter() {
  if (!deletingChapter.value) {
    return
  }

  deleting.value = true
  try {
    await $fetch(`/api/chapters/${deletingChapter.value.id}`, {
      method: 'DELETE'
    })
    await refreshChapterData()
    toast.add({
      title: `已删除章节「${deletingChapter.value.title}」`,
      color: 'success'
    })
    deleteOpen.value = false
  } catch (error) {
    toast.add({
      title: '删除章节失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    deleting.value = false
  }
}

useHead({
  title: () => project.value ? `${project.value.title} · 章节目录` : '章节目录'
})
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="chapters-panel"
  >
    <template #header>
      <UDashboardNavbar title="章节目录">
        <template #right>
          <UButton
            icon="i-lucide-plus"
            label="新建章节"
            :disabled="isBusy"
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
              章节说明
            </h2>
            <div class="space-y-3">
              <p class="text-base leading-7 text-default">
                章节按卷组织并按卷折叠。展开某卷后按页加载章节摘要，滚动到底部会自动加载下一页。
              </p>
              <p class="text-sm leading-6 text-muted">
                章节列表不加载正文；点击章节标题进入写作页，页面会自动保存标题与正文。新建、移动、删除章节和同一卷内的顺序调整都保留在此页。
              </p>
            </div>
          </div>
        </section>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(240px,1fr)] lg:items-start">
          <section>
            <h2 class="mb-3 font-serif text-lg font-semibold text-highlighted">
              章节列表
            </h2>

            <div
              v-if="volumeSummaries.length"
              class="space-y-6"
            >
              <div
                v-for="(item, index) in volumeSummaries"
                :key="item.volume.id"
                :class="index > 0 ? 'border-t border-default pt-6' : ''"
              >
                <ChapterVolumeSection
                  :project-id="projectId"
                  :volume="item.volume"
                  :label="item.label"
                  :total="item.count"
                  :refresh-token="refreshToken"
                  :layout-version="layoutVersion"
                  @move="openMove"
                  @remove="openDelete"
                  @layout-change="handleLayoutChange"
                />
              </div>
            </div>

            <UEmpty
              v-else
              icon="i-lucide-book-open-text"
              title="暂无卷"
              variant="naked"
            >
              <template #actions>
                <UButton
                  icon="i-lucide-plus"
                  label="新建章节"
                  :disabled="isBusy"
                  @click="openCreate"
                />
              </template>
            </UEmpty>
          </section>

          <section class="space-y-3">
            <h2 class="font-serif text-base font-semibold text-highlighted">
              卷分布
            </h2>
            <div
              v-if="volumeSummaries.length"
              class="space-y-3"
            >
              <div
                v-for="item in volumeSummaries"
                :key="`distribution-${item.volume.id}`"
              >
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="text-default">{{ item.label }}</span>
                  <span class="text-dimmed">{{ item.count }} 章 · {{ chapterPercent(item.count) }}%</span>
                </div>
                <UProgress
                  :model-value="chapterPercent(item.count)"
                  size="xs"
                  class="mt-1.5"
                />
              </div>
            </div>
            <p
              v-else
              class="text-sm text-muted"
            >
              暂无卷
            </p>
          </section>
        </div>
      </div>

      <UModal
        v-model:open="createOpen"
        title="新建章节"
      >
        <template #body>
          <div class="space-y-4">
            <UFormField
              label="所属卷"
              required
            >
              <USelect
                v-model="createForm.volumeId"
                :items="createVolumeItems"
                placeholder="选择所属卷"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="章节标题"
              required
            >
              <UInput
                v-model="createForm.title"
                placeholder="例如：第一章 潮声里的名字"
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
              :disabled="creating"
              @click="createOpen = false"
            />
            <UButton
              icon="i-lucide-plus"
              label="创建章节"
              :loading="creating"
              @click="createChapter"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="moveOpen"
        title="移动章节"
      >
        <template #body>
          <div
            v-if="movingChapter"
            class="space-y-4"
          >
            <p class="text-sm leading-6 text-muted">
              将「{{ movingChapter.title }}」移动到：
            </p>
            <UFormField label="目标卷">
              <USelect
                v-model="moveTargetId"
                :items="moveTargetItems"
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
              :disabled="moving"
              @click="moveOpen = false"
            />
            <UButton
              icon="i-lucide-route"
              label="移动"
              :disabled="!moveTargetId"
              :loading="moving"
              @click="moveChapter"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="deleteOpen"
        title="删除章节"
      >
        <template #body>
          <p
            v-if="deletingChapter"
            class="text-sm leading-6 text-muted"
          >
            删除章节「{{ deletingChapter.title }}」后无法恢复。
          </p>
        </template>
        <template #footer>
          <div class="flex w-full items-center justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="取消"
              :disabled="deleting"
              @click="deleteOpen = false"
            />
            <UButton
              color="error"
              icon="i-lucide-trash-2"
              label="删除章节"
              :loading="deleting"
              @click="deleteChapter"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
