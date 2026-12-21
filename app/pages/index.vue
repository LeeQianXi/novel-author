<!-- 展示工作台首页。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import { DEFAULT_NOVEL_GENRE, NOVEL_GENRE_MAX_LENGTH } from '#shared/constants'

useHead({ title: '工作台' })

const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const newOpen = ref(false)

const novelSchema = z.object({
  title: z.string().trim().min(1, '请先填写作品名称'),
  genre: z.string().trim().min(1, '请填写作品类型').max(NOVEL_GENRE_MAX_LENGTH, '作品类型过长'),
  premise: z.string(),
  targetWords: z.number().positive('目标字数必须大于 0')
})
type NovelSchema = z.output<typeof novelSchema>
const form = reactive<Partial<NovelSchema>>({
  title: '',
  genre: DEFAULT_NOVEL_GENRE,
  premise: '',
  targetWords: 200000
})

const {
  data: dashboard,
  error: dashboardQueryError,
  refresh: refreshDashboard
} = useDashboardQuery()
const { data: settings } = useWorkspaceSettingsQuery()
const dashboardError = computed(() => (
  dashboardQueryError.value
    ? getErrorMessage(dashboardQueryError.value, '加载工作台失败')
    : ''
))

const targetItems = computed(() => {
  const presets = [100000, 200000, 300000, 500000]
  const defaultValue = settings.value.defaultTargetWords
  const values = presets.includes(defaultValue)
    ? presets
    : [...presets, defaultValue].sort((a, b) => a - b)
  return values.map(words => ({
    label: formatWordCount(words),
    value: words
  }))
})

/** 将工作台默认设置填入新建作品表单。 */
function applyWorkspaceDefaults() {
  form.genre = settings.value.defaultGenre
  form.targetWords = settings.value.defaultTargetWords
}
watch(settings, applyWorkspaceDefaults, { immediate: true })

const novels = computed(() => dashboard.value.novels)
const pending = computed(() => dashboard.value.pendingApprovals)
const pendingCount = computed(() => dashboard.value.pendingApprovalCount)
const activeTasks = computed(() => dashboard.value.activeTasks)
const totalWords = computed(() => novels.value.reduce((total, project) => total + project.wordCount, 0))
const totalChapters = computed(() => novels.value.reduce((total, project) => total + project.chapterCount, 0))

/** 处理项目 标题。
 * @param novelId - 项目 ID
 */
function projectTitle(novelId: string) {
  return novels.value.find(project => project.id === novelId)?.title ?? ''
}

const stats = computed(() => [
  {
    label: '进行中的作品',
    value: String(novels.value.filter(project => project.status !== 'completed').length),
    icon: 'i-lucide-book-open-text'
  },
  {
    label: '总字数',
    value: formatWordCount(totalWords.value),
    icon: 'i-lucide-pen-line'
  },
  {
    label: '已写章节',
    value: String(totalChapters.value),
    icon: 'i-lucide-file-text'
  },
  {
    label: '待审批变更',
    value: String(pendingCount.value),
    icon: 'i-lucide-stamp'
  },
  {
    label: 'AI 任务在运行',
    value: String(dashboard.value.runningTaskCount),
    icon: 'i-lucide-workflow'
  },
  {
    label: 'AI 任务排队中',
    value: String(dashboard.value.queuedTaskCount),
    icon: 'i-lucide-list'
  }
])

const { mutateAsync: createNovelMutation, isLoading: creating } = useMutation({
  mutation: async (body: NovelSchema) => toNovelVo(await $fetch<NovelDto>('/api/novels', {
    method: 'POST',
    body
  })),
  /** 处理on 是否成功。
   * @param project - 项目
   */
  async onSuccess(project) {
    novelStore.upsert(project)
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.novels() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
  }
})

/** 创建项目。 */
async function createNovel(event: FormSubmitEvent<NovelSchema>) {
  try {
    const project = await createNovelMutation(event.data)
    newOpen.value = false
    form.title = ''
    form.premise = ''
    applyWorkspaceDefaults()
    toast.add({
      title: '作品已创建',
      color: 'success'
    })
    router.push(`/novels/${project.id}`)
  } catch (error) {
    toast.add({
      title: '创建作品失败',
      description: getErrorMessage(error, '请稍后重试'),
      color: 'error'
    })
  }
}
</script>

<template>
  <UDashboardPanel id="dashboard-panel">
    <template #header>
      <UDashboardNavbar title="工作台">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            icon="i-lucide-plus"
            label="新建作品"
            @click="newOpen = true"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <UContainer>
        <InlineError
          v-if="dashboardError"
          title="加载工作台失败"
          :message="dashboardError"
          @retry="refreshDashboard()"
        />
        <div
          v-if="!dashboardError"
          class="metric-grid"
        >
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </div>

        <div
          v-if="!dashboardError"
          class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
        >
          <section>
            <div class="mb-3 flex items-center justify-between">
              <h2 class="font-serif text-lg font-semibold text-highlighted">
                我的作品
              </h2>
              <span class="text-xs text-dimmed">{{ novels.length }} 部</span>
            </div>

            <UPageGrid v-if="novels.length">
              <ProjectCard
                v-for="project in novels"
                :key="project.id"
                :project="project"
              />
            </UPageGrid>

            <UEmpty
              v-else
              icon="i-lucide-book-plus"
              title="从第一部作品开始"
              variant="naked"
            >
              <template #actions>
                <UButton
                  icon="i-lucide-plus"
                  label="新建作品"
                  @click="newOpen = true"
                />
              </template>
            </UEmpty>
          </section>

          <aside class="space-y-6">
            <div class="overflow-hidden rounded-2xl border border-default bg-elevated/30">
              <div class="flex items-center justify-between border-b border-default px-4 py-3">
                <h2 class="text-sm font-semibold text-highlighted">
                  待我处理
                </h2>
                <UBadge
                  color="warning"
                  variant="subtle"
                  size="sm"
                >
                  {{ pendingCount }}
                </UBadge>
              </div>

              <ul
                v-if="pending.length"
                class="divide-y divide-default"
              >
                <li
                  v-for="item in pending.slice(0, 4)"
                  :key="item.id"
                >
                  <NuxtLink
                    :to="`/novels/${item.novelId}/tasks?tab=approvals`"
                    class="block px-4 py-3 transition hover:bg-elevated"
                  >
                    <div class="flex items-center gap-2">
                      <UBadge
                        color="neutral"
                        variant="subtle"
                        size="xs"
                      >
                        {{ APPROVAL_KIND_META[item.kind] }}
                      </UBadge>
                      <span class="ml-auto text-[11px] text-dimmed">{{ item.createdAtLabel }}</span>
                    </div>
                    <p class="mt-1.5 text-sm font-medium text-highlighted">
                      {{ item.title }}
                    </p>
                    <p class="mt-1 truncate text-xs text-muted">
                      {{ item.novelTitle ?? projectTitle(item.novelId) }}
                    </p>
                  </NuxtLink>
                </li>
              </ul>
              <p
                v-else
                class="px-4 py-8 text-center text-sm text-dimmed"
              >
                暂无
              </p>
            </div>

            <div class="overflow-hidden rounded-2xl border border-default">
              <div class="flex items-center justify-between border-b border-default px-4 py-3">
                <h2 class="text-sm font-semibold text-highlighted">
                  AI 团队 · 运行中
                </h2>
                <UIcon
                  name="i-lucide-activity"
                  class="size-4 text-dimmed"
                />
              </div>

              <ul
                v-if="activeTasks.length"
                class="divide-y divide-default"
              >
                <li
                  v-for="task in activeTasks.slice(0, 4)"
                  :key="task.id"
                  class="px-4 py-3"
                >
                  <div class="flex items-center gap-2">
                    <UBadge
                      :color="TASK_STATUS_META[task.status].color"
                      variant="subtle"
                      size="xs"
                    >
                      {{ TASK_STATUS_META[task.status].label }}
                    </UBadge>
                    <span class="ml-auto text-[11px] text-dimmed">{{ task.updatedAtLabel }}</span>
                  </div>
                  <p class="mt-1.5 text-sm font-medium text-highlighted">
                    {{ task.title }}
                  </p>
                  <p class="mt-1 text-xs text-dimmed">
                    {{ task.novelTitle ?? projectTitle(task.novelId) }}
                  </p>
                  <UProgress
                    v-if="task.progress"
                    :model-value="task.progress"
                    size="xs"
                    class="mt-2"
                  />
                </li>
              </ul>
              <p
                v-else
                class="px-4 py-8 text-center text-sm text-dimmed"
              >
                暂无
              </p>
            </div>
          </aside>
        </div>

        <UModal
          v-model:open="newOpen"
          title="新建作品"
        >
          <template #body>
            <UForm
              id="new-project-form"
              :schema="novelSchema"
              :state="form"
              class="space-y-4"
              @submit="createNovel"
            >
              <UFormField
                label="作品名称"
                name="title"
                required
              >
                <UInput
                  v-model="form.title"
                  placeholder="例如：长夜渡灯"
                  class="w-full"
                />
              </UFormField>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField
                  label="类型"
                  name="genre"
                >
                  <UInput
                    v-model="form.genre"
                    :maxlength="NOVEL_GENRE_MAX_LENGTH"
                    placeholder="例如：东方悬疑、科幻、公路冒险"
                    class="w-full"
                  />
                </UFormField>
                <UFormField
                  label="目标字数"
                  name="targetWords"
                >
                  <USelect
                    v-model="form.targetWords"
                    :items="targetItems"
                    class="w-full"
                  />
                </UFormField>
              </div>

              <UFormField
                label="一句话简介"
                name="premise"
              >
                <UTextarea
                  v-model="form.premise"
                  :rows="3"
                  placeholder="这部作品想讲一个怎样的故事？"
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
                @click="newOpen = false"
              />
              <UButton
                type="submit"
                form="new-project-form"
                icon="i-lucide-plus"
                label="创建作品"
                :loading="creating"
                :disabled="creating"
              />
            </div>
          </template>
        </UModal>
      </UContainer>
    </template>
  </UDashboardPanel>
</template>
