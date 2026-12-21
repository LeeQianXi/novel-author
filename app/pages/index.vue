<!-- 展示工作台首页。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import { z } from 'zod'
import type { Project, ProjectGenre } from '~/types/studio'
import { PROJECT_GENRES } from '~/types/enums'
import { useDashboardQuery, useWorkspaceSettingsQuery } from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { APPROVAL_KIND_META, PROJECT_GENRE_LABELS, formatWordCount, TASK_STATUS_META } from '~/utils/studio'

useHead({ title: '工作台' })

const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const newOpen = ref(false)
const form = reactive<{
  /** 标题。 */
  title: string
  /** 题材。 */
  genre: ProjectGenre
  /** 前情提要。 */
  premise: string
  /** target字数。 */
  targetWords: number
}>({
  title: '',
  genre: PROJECT_GENRES[0],
  premise: '',
  targetWords: 200000
})

const projectSchema = z.object({
  title: z.string().trim().min(1, '请先填写作品名称'),
  genre: z.enum(PROJECT_GENRES, '请选择作品类型'),
  premise: z.string(),
  targetWords: z.number().positive('目标字数必须大于 0')
})

const genreItems = PROJECT_GENRES.map(genre => ({
  label: PROJECT_GENRE_LABELS[genre],
  value: genre
}))

const settingsQuery = useWorkspaceSettingsQuery()
const dashboardQuery = useDashboardQuery()
await Promise.all([
  dashboardQuery.refresh(),
  settingsQuery.refresh()
])
const { data: dashboard } = dashboardQuery
const { data: settings } = settingsQuery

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
applyWorkspaceDefaults()

const novels = computed(() => dashboard.value.novels)
const pending = computed(() => dashboard.value.pendingApprovals)
const activeTasks = computed(() => dashboard.value.activeTasks)
const totalWords = computed(() => novels.value.reduce((total, project) => total + project.wordCount, 0))
const totalChapters = computed(() => novels.value.reduce((total, project) => total + project.chapterCount, 0))

/** 处理项目 标题。
 * @param projectId - 项目 ID
 */
function projectTitle(projectId: string) {
  return novels.value.find(project => project.id === projectId)?.title ?? ''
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
    value: String(pending.value.length),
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

const { mutateAsync: createProjectMutation, isLoading: creating } = useMutation({
  mutation: (body: z.infer<typeof projectSchema>) => $fetch<Project>('/api/novels', {
    method: 'POST',
    body
  }),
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
async function createProject() {
  try {
    const project = await createProjectMutation({ ...form })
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
      description: error instanceof Error ? error.message : '请稍后重试',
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
        <div class="metric-grid">
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </div>

        <div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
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
                  {{ pending.length }}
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
                    :to="`/novels/${item.projectId}/tasks?tab=approvals`"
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
                      <span class="ml-auto text-[11px] text-dimmed">{{ item.createdAt }}</span>
                    </div>
                    <p class="mt-1.5 text-sm font-medium text-highlighted">
                      {{ item.title }}
                    </p>
                    <p class="mt-1 truncate text-xs text-muted">
                      {{ projectTitle(item.projectId) }}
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
                    <span class="ml-auto text-[11px] text-dimmed">{{ task.updatedAt }}</span>
                  </div>
                  <p class="mt-1.5 text-sm font-medium text-highlighted">
                    {{ task.title }}
                  </p>
                  <p class="mt-1 text-xs text-dimmed">
                    {{ projectTitle(task.projectId) }} · {{ task.model ?? '等待模型池领取' }}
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
              :schema="projectSchema"
              :state="form"
              class="space-y-4"
              @submit="createProject"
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
                  <USelect
                    v-model="form.genre"
                    :items="genreItems"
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
