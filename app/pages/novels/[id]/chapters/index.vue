<!-- 管理分卷和章节列表。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ChapterSummaryVo } from '~/types/vo'

const route = useRoute()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const { data: novel } = useNovelQuery(novelId)
const {
  data: stats,
  error: chapterStatsQueryError,
  refresh: refreshChapterStats
} = useNovelChapterStatsQuery(novelId)
const statsError = computed(() => (
  chapterStatsQueryError.value
    ? getErrorMessage(chapterStatsQueryError.value, '加载章节目录失败')
    : ''
))
const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value)

const createOpen = ref(false)
const createSchema = z.object({
  volumeId: z.string().min(1, '请选择所属卷'),
  title: z.string().trim().min(1, '请填写章节标题')
})
type CreateSchema = z.output<typeof createSchema>
const createForm = reactive<Partial<CreateSchema>>({
  volumeId: '',
  title: ''
})

const moveOpen = ref(false)
const movingChapter = ref<ChapterSummaryVo | null>(null)
const moveSchema = z.object({
  targetVolumeId: z.string().min(1, '请选择目标卷')
})
type MoveSchema = z.output<typeof moveSchema>
const moveForm = reactive<Partial<MoveSchema>>({
  targetVolumeId: ''
})

const deleteOpen = ref(false)
const deletingChapter = ref<ChapterSummaryVo | null>(null)

const layoutVersion = ref(0)
const volumesOpen = ref(false)

const { mutateAsync: createChapterMutation, isLoading: creating } = useMutation({
  mutation: async (input: CreateSchema) => toChapterVo(await $fetch<ChapterDto>(`/api/novels/${novelId.value}/chapters`, {
    method: 'POST',
    body: input
  })),
  /** on是否成功。 */
  async onSuccess() {
    await refreshChapterData()
  }
})

const { mutateAsync: moveChapterMutation, isLoading: moving } = useMutation({
  mutation: (input: { chapterId: string, targetVolumeId: string }) => $fetch(`/api/novels/${novelId.value}/chapters/${input.chapterId}/move`, {
    method: 'POST',
    body: { targetVolumeId: input.targetVolumeId }
  }),
  /** on是否成功。 */
  async onSuccess() {
    await refreshChapterData()
  }
})

const { mutateAsync: deleteChapterMutation, isLoading: deleting } = useMutation({
  mutation: (id: string) => $fetch<{ ok: boolean }>(`/api/novels/${novelId.value}/chapters/${id}`, { method: 'DELETE' }),
  /** on是否成功。 */
  async onSuccess() {
    await refreshChapterData()
  }
})

const isBusy = computed(() => creating.value || moving.value || deleting.value)

const volumeSummaries = computed(() => {
  const counts = new Map(stats.value.volumes.map(item => [item.volumeId, item.count]))
  return (project.value?.volumes ?? []).map((volume, index) => ({
    volume,
    label: formatVolumeTitle(index, volume.title),
    count: counts.get(volume.id) ?? 0
  }))
})

const chapterCounts = computed<Record<string, number>>(() => {
  return Object.fromEntries(
    volumeSummaries.value.map(item => [item.volume.title, item.count])
  )
})

const createVolumeItems = computed(() => (project.value?.volumes ?? [])
  .map((volume, index) => ({
    label: formatVolumeTitle(index, volume.title),
    value: volume.id
  })))

const moveTargetItems = computed(() => {
  const currentVolumeId = (project.value?.volumes ?? [])
    .find(volume => volume.title === movingChapter.value?.volumeTitle)?.id
  return (project.value?.volumes ?? [])
    .map((volume, index) => ({
      label: formatVolumeTitle(index, volume.title),
      value: volume.id
    }))
    .filter(item => item.value !== currentVolumeId)
})

/** 处理章节 Percent。
 * @param count - 数量
 */
function chapterPercent(count: number) {
  if (!stats.value.total) {
    return 0
  }
  return Math.round(count / stats.value.total * 100)
}

/** handleLayoutChange。 */
function handleLayoutChange() {
  layoutVersion.value += 1
}

/** 刷新章节 数据。 */
async function refreshChapterData() {
  await Promise.all([
    queryCache.invalidateQueries({ key: queryKeys.chapterPages(novelId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.chapters(novelId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.chapterStats(novelId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.novel(novelId.value), exact: true }),
    queryCache.invalidateQueries({ key: queryKeys.dashboard() })
  ])
}

/** 打开create。 */
function openCreate() {
  if (isBusy.value) {
    return
  }
  const volumes = project.value?.volumes ?? []
  createForm.volumeId = volumes[volumes.length - 1]?.id ?? ''
  createForm.title = '未命名章节'
  createOpen.value = true
}

/** 打开move。
 * @param chapter - 章节
 */
function openMove(chapter: ChapterSummaryVo) {
  if (isBusy.value || (project.value?.volumes.length ?? 0) < 2) {
    return
  }
  movingChapter.value = chapter
  moveForm.targetVolumeId = ''
  moveOpen.value = true
}

/** 打开delete。
 * @param chapter - 章节
 */
function openDelete(chapter: ChapterSummaryVo) {
  if (isBusy.value) {
    return
  }
  deletingChapter.value = chapter
  deleteOpen.value = true
}

/** 创建章节。 */
async function createChapter(event: FormSubmitEvent<CreateSchema>) {
  try {
    const chapter = await createChapterMutation(event.data)
    createOpen.value = false
    await navigateTo(`/novels/${novelId.value}/chapters/${chapter.id}`)
  } catch (error) {
    toast.add({
      title: '新建章节失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

/** 移动章节。 */
async function moveChapter(event: FormSubmitEvent<MoveSchema>) {
  const chapter = movingChapter.value
  if (!chapter) {
    return
  }

  try {
    await moveChapterMutation({
      chapterId: chapter.id,
      targetVolumeId: event.data.targetVolumeId
    })
    toast.add({
      title: `已移动章节「${chapter.title}」`,
      color: 'success'
    })
    moveOpen.value = false
  } catch (error) {
    toast.add({
      title: '移动章节失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}

/** 删除章节。 */
async function deleteChapter() {
  const chapter = deletingChapter.value
  if (!chapter) {
    return
  }

  try {
    await deleteChapterMutation(chapter.id)
    toast.add({
      title: `已删除章节「${chapter.title}」`,
      color: 'success'
    })
    deleteOpen.value = false
  } catch (error) {
    toast.add({
      title: '删除章节失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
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
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-layers"
            label="管理卷"
            @click="volumesOpen = true"
          />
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
      <div class="page-stack">
        <section class="page-intro">
          <div class="page-intro__body">
            <h2 class="page-intro__title">
              章节说明
            </h2>
            <p class="page-intro__lead">
              章节按卷组织并按卷折叠。展开某卷后按页加载章节摘要，滚动到底部会自动加载下一页。
            </p>
            <p class="page-intro__hint">
              章节列表不加载正文；点击章节标题进入写作页，页面会自动保存标题与正文。新建、移动、删除章节和同一卷内的顺序调整都保留在此页；卷的添加、编辑、删除、排序与章节迁移通过页头「管理卷」完成。
            </p>
          </div>
        </section>

        <InlineError
          v-if="statsError"
          title="加载章节目录失败"
          :message="statsError"
          @retry="refreshChapterStats()"
        />

        <div class="page-columns">
          <section>
            <div class="section-head">
              <h2 class="section-title">
                章节列表
              </h2>
            </div>

            <div
              v-if="!statsError && volumeSummaries.length"
              class="volume-list"
            >
              <div
                v-for="item in volumeSummaries"
                :key="item.volume.id"
                class="volume-item"
              >
                <ChapterVolumeSection
                  :novel-id="novelId"
                  :volume="item.volume"
                  :label="item.label"
                  :total="item.count"
                  :layout-version="layoutVersion"
                  @move="openMove"
                  @remove="openDelete"
                  @layout-change="handleLayoutChange"
                />
              </div>
            </div>

            <UEmpty
              v-else-if="!statsError"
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
            <p
              v-else
              class="page-intro__hint"
            >
              章节统计加载失败，暂无法加载章节列表。
            </p>
          </section>

          <section>
            <div class="section-head">
              <h2 class="section-title section-title--small">
                卷分布
              </h2>
            </div>
            <div
              v-if="!statsError && volumeSummaries.length"
              class="distribution-list"
            >
              <div
                v-for="item in volumeSummaries"
                :key="`distribution-${item.volume.id}`"
                class="distribution-row"
              >
                <div class="distribution-head">
                  <span class="distribution-name">{{ item.label }}</span>
                  <span class="distribution-meta">{{ item.count }} 章 · {{ chapterPercent(item.count) }}%</span>
                </div>
                <UProgress
                  :model-value="chapterPercent(item.count)"
                  size="xs"
                  class="distribution-progress"
                />
              </div>
            </div>
            <p
              v-else
              class="page-intro__hint"
            >
              {{ statsError ? '章节统计加载失败' : '暂无卷' }}
            </p>
          </section>
        </div>
      </div>

      <UModal
        v-model:open="createOpen"
        title="新建章节"
      >
        <template #body>
          <UForm
            id="chapter-create-form"
            :schema="createSchema"
            :state="createForm"
            class="modal-body"
            @submit="createChapter"
          >
            <UFormField
              label="所属卷"
              name="volumeId"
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
              name="title"
              required
            >
              <UInput
                v-model="createForm.title"
                placeholder="例如：第一章 潮声里的名字"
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
              :disabled="creating"
              @click="createOpen = false"
            />
            <UButton
              type="submit"
              form="chapter-create-form"
              icon="i-lucide-plus"
              label="创建章节"
              :loading="creating"
              :disabled="creating"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="moveOpen"
        title="移动章节"
      >
        <template #body>
          <UForm
            v-if="movingChapter"
            id="chapter-move-form"
            :schema="moveSchema"
            :state="moveForm"
            class="modal-body"
            @submit="moveChapter"
          >
            <p>
              将「{{ movingChapter.title }}」移动到：
            </p>
            <UFormField
              label="目标卷"
              name="targetVolumeId"
            >
              <USelect
                v-model="moveForm.targetVolumeId"
                :items="moveTargetItems"
                placeholder="选择目标卷"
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
              :disabled="moving"
              @click="moveOpen = false"
            />
            <UButton
              type="submit"
              form="chapter-move-form"
              icon="i-lucide-route"
              label="移动"
              :loading="moving"
              :disabled="moving"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="deleteOpen"
        title="删除章节"
      >
        <template #body>
          <div
            v-if="deletingChapter"
            class="modal-body"
          >
            <p>
              删除章节「{{ deletingChapter.title }}」后无法恢复。
            </p>
          </div>
        </template>
        <template #footer>
          <div class="modal-actions">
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
              :disabled="deleting"
              @click="deleteChapter"
            />
          </div>
        </template>
      </UModal>

      <NovelVolumesSlideover
        v-model:open="volumesOpen"
        :novel-id="novelId"
        :volumes="project.volumes"
        :chapter-counts="chapterCounts"
      />
    </template>
  </UDashboardPanel>
</template>
