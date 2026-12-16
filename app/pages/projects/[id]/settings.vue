<script setup lang="ts">
import {
  useNovelChapterStatsQuery,
  useNovelQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import {
  COVER_CLASS,
  COVER_LABEL,
  formatWordCount,
  PROJECT_STATUS_META
} from '~/utils/studio'

const route = useRoute()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const chapterStatsQuery = useNovelChapterStatsQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  chapterStatsQuery.refresh()
])
const { data: chapterStats } = chapterStatsQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)
const editOpen = ref(false)

const chapterCounts = computed<Record<string, number>>(() => {
  const counts = new Map(chapterStats.value.volumes.map(item => [item.volumeId, item.count]))
  return Object.fromEntries(
    (project.value?.volumes ?? []).map(volume => [volume.title, counts.get(volume.id) ?? 0])
  )
})

useHead({
  title: () => project.value ? `${project.value.title} · 小说设置` : '小说设置'
})
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-settings-panel"
  >
    <template #header>
      <UDashboardNavbar title="小说设置" />
    </template>

    <template #body>
      <div class="space-y-8">
        <section class="border-b border-default pb-6">
          <div class="max-w-4xl space-y-3">
            <h2 class="font-serif text-2xl font-semibold text-highlighted">
              设置说明
            </h2>
            <div class="space-y-3">
              <p class="text-base leading-7 text-default">
                这里展示作品当前的完整设置。点击「编辑设置」可以修改基本信息、写作目标和封面；卷在下方单独管理。
              </p>
              <p class="text-sm leading-6 text-muted">
                修改后会同步到工作台、项目概览和侧边栏；卷序号按顺序自动生成，重命名卷会同步章节，已有章节的卷需先迁移章节才能删除。
              </p>
            </div>
          </div>
        </section>

        <section class="space-y-4">
          <div class="flex items-center justify-between gap-3">
            <h2 class="font-serif text-xl font-semibold text-highlighted">
              作品详情
            </h2>
            <UButton
              icon="i-lucide-pencil"
              label="编辑设置"
              @click="editOpen = true"
            />
          </div>

          <div class="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)] lg:items-start">
            <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div>
                <dt class="text-xs text-dimmed">
                  作品名称
                </dt>
                <dd class="mt-1 wrap-break-word text-sm text-highlighted">
                  {{ project.title }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-dimmed">
                  类型
                </dt>
                <dd class="mt-1 text-sm text-default">
                  {{ project.genre }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-dimmed">
                  状态
                </dt>
                <dd class="mt-1">
                  <UBadge
                    :color="PROJECT_STATUS_META[project.status].color"
                    variant="subtle"
                    size="sm"
                  >
                    {{ PROJECT_STATUS_META[project.status].label }}
                  </UBadge>
                </dd>
              </div>
              <div>
                <dt class="text-xs text-dimmed">
                  目标字数
                </dt>
                <dd class="mt-1 text-sm text-default">
                  {{ formatWordCount(project.targetWords) }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-dimmed">
                  封面色
                </dt>
                <dd class="mt-1 flex items-center gap-2 text-sm text-default">
                  <span :class="['size-4 shrink-0 rounded', COVER_CLASS[project.cover]]" />
                  {{ COVER_LABEL[project.cover] }}
                </dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-xs text-dimmed">
                  一句话简介
                </dt>
                <dd class="mt-1 whitespace-pre-line text-sm leading-6 text-default">
                  {{ project.premise || '—' }}
                </dd>
              </div>
            </dl>

            <div :class="['flex h-40 flex-col justify-between rounded-xl p-4', COVER_CLASS[project.cover]]">
              <div class="flex items-start justify-between gap-2">
                <UBadge
                  :color="PROJECT_STATUS_META[project.status].color"
                  variant="solid"
                  size="sm"
                >
                  {{ PROJECT_STATUS_META[project.status].label }}
                </UBadge>
                <span class="text-xs font-medium tracking-wide text-default/70">{{ project.genre }}</span>
              </div>
              <p class="break-words font-serif text-xl font-semibold tracking-wide text-highlighted">
                {{ project.title }}
              </p>
            </div>
          </div>
        </section>

        <NovelVolumesSection
          :project-id="projectId"
          :volumes="project.volumes"
          :chapter-counts="chapterCounts"
        />
      </div>

      <NovelSettingsSlideover
        v-model:open="editOpen"
        :project-id="projectId"
        :project="project"
      />
    </template>
  </UDashboardPanel>
</template>
