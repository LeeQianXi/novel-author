<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Chapter } from '~/types/studio'
import {
  useNovelApprovalsQuery,
  useNovelChaptersQuery,
  useNovelNodesQuery,
  useNovelNodeTypesQuery,
  useNovelQuery,
  useNovelTasksQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { clearChapterPageCache } from '~/utils/chapterCache'
import { APPROVAL_KIND_META, formatVolumeTitle, formatWordCount, PROJECT_STATUS_META } from '~/utils/studio'

const route = useRoute()
const router = useRouter()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const chaptersQuery = useNovelChaptersQuery(projectId)
const approvalsQuery = useNovelApprovalsQuery(projectId)
const nodesQuery = useNovelNodesQuery(projectId)
const nodeTypesQuery = useNovelNodeTypesQuery(projectId)
const tasksQuery = useNovelTasksQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  chaptersQuery.refresh(),
  approvalsQuery.refresh(),
  nodesQuery.refresh(),
  nodeTypesQuery.refresh(),
  tasksQuery.refresh()
])
const { data: chapters } = chaptersQuery
const { data: approvals } = approvalsQuery
const { data: allNodes } = nodesQuery
const { data: nodeTypes } = nodeTypesQuery
const { data: tasks } = tasksQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

useHead({ title: () => project.value ? `${project.value.title} · 概览` : '作品概览' })

const pending = computed(() => approvals.value.filter(item => item.status === 'pending'))

function volumeLabel(title: string) {
  const volumes = project.value?.volumes ?? []
  const index = volumes.findIndex(volume => volume.title === title)
  return index >= 0 ? formatVolumeTitle(index, title) : title
}

const continueChapter = computed(() => {
  const list = chapters.value
  return list.find(item => item.status === 'draft')
    ?? list.find(item => item.status === 'review')
    ?? [...list].reverse().find(item => item.status === 'canon')
    ?? list[0]
})

function nodeCountOfType(typeId: string) {
  return allNodes.value.filter(node => node.nodeTypeId === typeId).length
}

const stats = computed(() => {
  if (!project.value) {
    return []
  }
  return [
    {
      label: '已写字数',
      value: formatWordCount(project.value.wordCount),
      icon: 'i-lucide-pen-line'
    },
    {
      label: '目标字数',
      value: formatWordCount(project.value.targetWords),
      icon: 'i-lucide-target'
    },
    {
      label: '已写章节',
      value: String(chapters.value.length),
      icon: 'i-lucide-file-text'
    },
    {
      label: '待审批',
      value: String(pending.value.length),
      icon: 'i-lucide-stamp'
    },
    {
      label: 'AI 任务在运行',
      value: String(tasks.value.filter(task => task.status === 'running').length),
      icon: 'i-lucide-workflow'
    },
    {
      label: 'AI 任务排队中',
      value: String(tasks.value.filter(task => task.status === 'queued').length),
      icon: 'i-lucide-list'
    }
  ]
})

async function newChapter() {
  const chapter = await $fetch<Chapter>(`/api/novels/${projectId.value}/chapters`, { method: 'POST' })
  await Promise.all([
    queryCache.invalidateQueries({ key: queryKeys.chapters(projectId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.chapterStats(projectId.value) }),
    queryCache.invalidateQueries({ key: queryKeys.novel(projectId.value), exact: true }),
    queryCache.invalidateQueries({ key: queryKeys.dashboard() })
  ])
  await clearChapterPageCache(projectId.value)
  router.push(`/projects/${projectId.value}/chapters/${chapter.id}`)
}
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-overview-panel"
  >
    <template #header>
      <UDashboardNavbar :title="project.title">
        <template #right>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-shapes"
            label="节点"
            :to="`/projects/${project.id}/nodes`"
          />
          <UButton
            icon="i-lucide-pen-line"
            label="继续写作"
            :to="continueChapter
              ? `/projects/${project.id}/chapters/${continueChapter.id}`
              : `/projects/${project.id}/chapters`"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge
          :color="PROJECT_STATUS_META[project.status].color"
          variant="subtle"
          size="sm"
        >
          {{ PROJECT_STATUS_META[project.status].label }}
        </UBadge>
        <span class="text-xs text-dimmed">{{ project.genre }}</span>
        <span class="text-xs text-dimmed">· {{ project.volumes.length }} 卷</span>
      </div>
      <p class="max-w-2xl text-sm leading-6 text-muted">
        {{ project.premise }}
      </p>
      <div class="space-y-6">
        <UPageGrid>
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </UPageGrid>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section class="overflow-hidden rounded-2xl border border-default">
            <div class="flex items-center justify-between border-b border-default px-4 py-3">
              <h2 class="font-serif text-base font-semibold text-highlighted">
                章节链
              </h2>
              <UButton
                color="neutral"
                variant="ghost"
                size="xs"
                icon="i-lucide-plus"
                label="新建章节"
                @click="newChapter"
              />
            </div>

            <ul
              v-if="chapters.length"
              class="divide-y divide-default"
            >
              <li
                v-for="(chapter, index) in chapters"
                :key="chapter.id"
              >
                <NuxtLink
                  :to="`/projects/${project.id}/chapters/${chapter.id}`"
                  class="group flex gap-3 px-4 py-3 transition hover:bg-elevated"
                >
                  <span class="mt-0.5 font-mono text-[11px] text-dimmed">
                    {{ String(index + 1).padStart(2, '0') }}
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <p class="truncate text-sm font-medium text-highlighted">
                        {{ chapter.title }}
                      </p>
                      <ChapterStatusBadge
                        :status="chapter.status"
                        class="ml-auto shrink-0"
                      />
                    </div>
                    <p class="mt-1 line-clamp-1 text-xs text-muted">
                      {{ chapter.summary }}
                    </p>
                    <p class="mt-1 text-[11px] text-dimmed">
                      {{ volumeLabel(chapter.volume) }} · {{ chapter.words }} 字 · {{ chapter.updatedAt }}
                    </p>
                  </div>
                  <UIcon
                    name="i-lucide-chevron-right"
                    class="mt-0.5 size-4 shrink-0 text-dimmed transition group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </NuxtLink>
              </li>
            </ul>

            <div
              v-else
              class="px-6 py-14 text-center"
            >
              <div class="mx-auto grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
                <UIcon
                  name="i-lucide-feather"
                  class="size-5"
                />
              </div>
              <p class="mt-3 text-sm font-medium text-highlighted">
                还没有章节
              </p>
              <p class="mt-1 text-xs text-muted">
                建立第一章，开始把故事写成可追溯的章节链。
              </p>
              <UButton
                class="mt-4"
                icon="i-lucide-plus"
                label="新建章节"
                @click="newChapter"
              />
            </div>
          </section>

          <aside class="space-y-6">
            <section class="overflow-hidden rounded-2xl border border-default">
              <div class="flex items-center justify-between border-b border-default px-4 py-3">
                <h2 class="text-sm font-semibold text-highlighted">
                  节点类型
                </h2>
                <UIcon
                  name="i-lucide-shapes"
                  class="size-4 text-dimmed"
                />
              </div>

              <ul
                v-if="nodeTypes.length"
                class="divide-y divide-default"
              >
                <li
                  v-for="type in nodeTypes"
                  :key="type.id"
                >
                  <NuxtLink
                    :to="`/projects/${project.id}/${type.type}`"
                    class="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-elevated"
                  >
                    <span class="grid size-7 shrink-0 place-items-center rounded-md bg-elevated text-muted">
                      <UIcon
                        :name="type.icon"
                        class="size-3.5"
                      />
                    </span>
                    <span class="min-w-0 flex-1 truncate text-sm text-default">{{ type.name }}</span>
                    <span class="text-xs text-dimmed">{{ nodeCountOfType(type.id) }}</span>
                  </NuxtLink>
                </li>
              </ul>
              <p
                v-else
                class="px-4 py-8 text-center text-sm text-dimmed"
              >
                暂无
              </p>
            </section>

            <section class="overflow-hidden rounded-2xl border border-default bg-elevated/30">
              <div class="flex items-center justify-between border-b border-default px-4 py-3">
                <h2 class="text-sm font-semibold text-highlighted">
                  待审批
                </h2>
                <NuxtLink
                  :to="`/projects/${project.id}/tasks?tab=approvals`"
                  class="text-xs text-primary hover:underline"
                >
                  全部
                </NuxtLink>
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
                    :to="`/projects/${project.id}/tasks?tab=approvals`"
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
                  </NuxtLink>
                </li>
              </ul>
              <p
                v-else
                class="px-4 py-8 text-center text-sm text-dimmed"
              >
                正典状态已与章节链同步。
              </p>
            </section>
          </aside>
        </div>
      </div>
    </template>
  </UDashboardPanel>
</template>
