<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Project } from '~/types/studio'
import { useDashboardQuery } from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { APPROVAL_KIND_META, formatWordCount, TASK_STATUS_META } from '~/utils/studio'

useHead({ title: '工作台' })

const router = useRouter()
const toast = useToast()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const newOpen = ref(false)
const form = reactive({
  title: '',
  genre: '东方悬疑',
  premise: '',
  targetWords: 200000
})

const genreItems = ['东方悬疑', '东方奇幻', '悬疑推理', '公路奇幻', '都市', '科幻', '历史'].map(genre => ({
  label: genre,
  value: genre
}))
const targetItems = [100000, 200000, 300000, 500000].map(words => ({
  label: formatWordCount(words),
  value: words
}))

const dashboardQuery = useDashboardQuery()
await dashboardQuery.refresh()
const { data: dashboard } = dashboardQuery

const novels = computed(() => dashboard.value.novels)
const pending = computed(() => dashboard.value.pendingApprovals)
const activeTasks = computed(() => dashboard.value.activeTasks)
const totalWords = computed(() => novels.value.reduce((total, project) => total + project.wordCount, 0))
const totalChapters = computed(() => novels.value.reduce((total, project) => total + project.chapterCount, 0))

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

async function createProject() {
  if (!form.title.trim()) {
    toast.add({ title: '请先填写作品名称', color: 'warning' })
    return
  }

  try {
    const project = await $fetch<Project>('/api/novels', {
      method: 'POST',
      body: { ...form }
    })
    novelStore.upsert(project)
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.novels() }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() })
    ])
    newOpen.value = false
    form.title = ''
    form.premise = ''
    toast.add({
      title: '作品已创建',
      color: 'success'
    })
    router.push(`/projects/${project.id}`)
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
  <UPage>
    <UContainer>
      <UPageHeader
        title="工作台"
      >
        <template #links>
          <UButton
            to="/models"
            color="neutral"
            variant="outline"
            icon="i-lucide-cpu"
            label="模型与角色"
          />
          <UButton
            icon="i-lucide-plus"
            label="新建作品"
            @click="newOpen = true"
          />
        </template>
      </UPageHeader>
    </UContainer>
    <UPageBody>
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

            <div
              v-else
              class="rounded-2xl border border-dashed border-default px-6 py-16 text-center"
            >
              <div class="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                <UIcon
                  name="i-lucide-book-plus"
                  class="size-6"
                />
              </div>
              <p class="mt-4 font-serif text-lg font-semibold text-highlighted">
                从第一部作品开始
              </p>
              <UButton
                class="mt-5"
                icon="i-lucide-plus"
                label="新建作品"
                @click="newOpen = true"
              />
            </div>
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
                    :to="`/projects/${item.projectId}/tasks?tab=approvals`"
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
                    <span class="ml-auto text-[11px] text-dimmed">{{ task.role }}</span>
                  </div>
                  <p class="mt-1.5 text-sm font-medium text-highlighted">
                    {{ task.title }}
                  </p>
                  <p class="mt-1 text-xs text-dimmed">
                    {{ projectTitle(task.projectId) }} · {{ task.model }}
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

            <UPageCard
              to="/models"
              icon="i-lucide-cpu"
              title="模型与角色"
            />
          </aside>
        </div>

        <UModal
          v-model:open="newOpen"
          title="新建作品"
        >
          <template #body>
            <div class="space-y-4">
              <UFormField
                label="作品名称"
                required
              >
                <UInput
                  v-model="form.title"
                  placeholder="例如：长夜渡灯"
                  class="w-full"
                />
              </UFormField>

              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField label="类型">
                  <USelect
                    v-model="form.genre"
                    :items="genreItems"
                    class="w-full"
                  />
                </UFormField>
                <UFormField label="目标字数">
                  <USelect
                    v-model="form.targetWords"
                    :items="targetItems"
                    class="w-full"
                  />
                </UFormField>
              </div>

              <UFormField label="一句话简介">
                <UTextarea
                  v-model="form.premise"
                  :rows="3"
                  placeholder="这部作品想讲一个怎样的故事？"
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
                @click="newOpen = false"
              />
              <UButton
                icon="i-lucide-plus"
                label="创建作品"
                @click="createProject"
              />
            </div>
          </template>
        </UModal>
      </UContainer>
    </UPageBody>
  </UPage>
</template>
