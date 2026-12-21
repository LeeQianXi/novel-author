<!-- 展示小说项目概览。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { Chapter } from '~/types/studio'
import {
  useNovelApprovalsQuery,
  useNovelChapterStatsQuery,
  useNovelContinueChapterQuery,
  useNovelNodesQuery,
  useNovelNodeTypesQuery,
  useNovelQuery,
  useNovelTasksQuery
} from '~/composables/useStudioQueries'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'
import { APPROVAL_KIND_META, PROJECT_GENRE_LABELS, formatVolumeTitle, formatWordCount, PROJECT_STATUS_META } from '~/utils/studio'

const route = useRoute()
const router = useRouter()
const queryCache = useQueryCache()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const chapterStatsQuery = useNovelChapterStatsQuery(projectId)
const continueChapterQuery = useNovelContinueChapterQuery(projectId)
const approvalsQuery = useNovelApprovalsQuery(projectId)
const nodesQuery = useNovelNodesQuery(projectId)
const nodeTypesQuery = useNovelNodeTypesQuery(projectId)
const tasksQuery = useNovelTasksQuery(projectId)
await Promise.all([
  novelQuery.refresh(),
  chapterStatsQuery.refresh(),
  continueChapterQuery.refresh(),
  approvalsQuery.refresh(),
  nodesQuery.refresh(),
  nodeTypesQuery.refresh(),
  tasksQuery.refresh()
])
const { data: chapterStats } = chapterStatsQuery
const { data: approvals } = approvalsQuery
const { data: allNodes } = nodesQuery
const { data: nodeTypes } = nodeTypesQuery
const { data: tasks } = tasksQuery
const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value)

useHead({ title: () => project.value ? `${project.value.title} · 概览` : '作品概览' })

const pending = computed(() => approvals.value.filter(item => item.status === 'pending'))

const continueChapter = computed(() => continueChapterQuery.data.value ?? null)

const volumeSummaries = computed(() => {
  const counts = new Map((chapterStats.value?.volumes ?? []).map(item => [item.volumeId, item.count]))
  return (project.value?.volumes ?? []).map((volume, index) => ({
    volume,
    label: formatVolumeTitle(index, volume.title),
    count: counts.get(volume.id) ?? 0
  }))
})

/** 处理节点 数量 Of 类型。
 * @param typeId - 类型 ID
 */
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
      value: String(chapterStats.value?.total ?? 0),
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

const { mutateAsync: createChapterMutation, isLoading: creatingChapter } = useMutation({
  mutation: () => $fetch<Chapter>(`/api/novels/${projectId.value}/chapters`, { method: 'POST' }),
  /** on是否成功。 */
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.chapterStats(projectId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.continueChapter(projectId.value) }),
      queryCache.invalidateQueries({ key: queryKeys.novel(projectId.value), exact: true }),
      queryCache.invalidateQueries({ key: queryKeys.dashboard() }),
      queryCache.invalidateQueries({ key: queryKeys.chapterPages(projectId.value) })
    ])
  }
})

/** new章节。 */
async function newChapter() {
  const chapter = await createChapterMutation()
  router.push(`/novels/${projectId.value}/chapters/${chapter.id}`)
}

const layoutVersion = ref(0)

/** handleLayoutChange。 */
function handleLayoutChange() {
  layoutVersion.value += 1
}
</script>

<template>
  <UDashboardPanel
    v-if="project"
    id="project-overview-panel"
  >
    <template #header>
      <UDashboardNavbar :title="project.title">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-shapes"
            label="节点"
            :to="`/novels/${project.id}/nodes`"
          />
          <UButton
            icon="i-lucide-pen-line"
            label="继续写作"
            :to="continueChapter
              ? `/novels/${project.id}/chapters/${continueChapter.id}`
              : `/novels/${project.id}/chapters`"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="page-stack overview">
        <header class="overview__header">
          <div class="overview__meta">
            <UBadge
              :color="PROJECT_STATUS_META[project.status].color"
              variant="subtle"
              size="sm"
            >
              {{ PROJECT_STATUS_META[project.status].label }}
            </UBadge>
            <span>{{ PROJECT_GENRE_LABELS[project.genre] }}</span>
            <span>· {{ project.volumes.length }} 卷</span>
          </div>
          <p class="overview__premise">
            {{ project.premise }}
          </p>
        </header>

        <div class="metric-grid">
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </div>

        <div class="page-columns">
          <section class="section-block">
            <div class="section-head">
              <h2 class="section-title">
                章节列表
              </h2>
              <UButton
                color="neutral"
                variant="ghost"
                size="xs"
                icon="i-lucide-plus"
                label="新建章节"
                :loading="creatingChapter"
                :disabled="creatingChapter"
                @click="newChapter"
              />
            </div>

            <div
              v-if="chapterStats.total"
              class="volume-list"
            >
              <div
                v-for="item in volumeSummaries"
                :key="item.volume.id"
                class="volume-item"
              >
                <ChapterVolumeSection
                  :project-id="projectId"
                  :volume="item.volume"
                  :label="item.label"
                  :total="item.count"
                  :layout-version="layoutVersion"
                  readonly
                  @layout-change="handleLayoutChange"
                />
              </div>
            </div>

            <div
              v-else
              class="empty-state overview__empty"
            >
              <div class="empty-state__icon">
                <UIcon
                  name="i-lucide-feather"
                  class="overview__empty-icon"
                />
              </div>
              <p class="empty-state__title">
                还没有章节
              </p>
              <p class="empty-state__text">
                建立第一章，开始把故事写成可追溯的章节链。
              </p>
              <UButton
                class="overview__empty-action"
                icon="i-lucide-plus"
                label="新建章节"
                :loading="creatingChapter"
                :disabled="creatingChapter"
                @click="newChapter"
              />
            </div>
          </section>

          <aside class="overview__aside">
            <section class="section-block">
              <div class="section-head">
                <h2 class="section-title section-title--small">
                  节点类型
                </h2>
                <UIcon
                  name="i-lucide-shapes"
                  class="overview__aside-icon"
                />
              </div>

              <ul
                v-if="nodeTypes.length"
                class="node-type-list"
              >
                <li
                  v-for="type in nodeTypes"
                  :key="type.id"
                >
                  <NuxtLink
                    :to="`/novels/${project.id}/nodes/${type.type}`"
                    class="node-type-link"
                  >
                    <span class="node-type-icon">
                      <UIcon
                        :name="type.icon"
                        class="node-type-glyph"
                      />
                    </span>
                    <span class="node-type-name">{{ type.name }}</span>
                    <span class="node-type-count">{{ nodeCountOfType(type.id) }}</span>
                  </NuxtLink>
                </li>
              </ul>
              <p
                v-else
                class="aside-empty"
              >
                暂无
              </p>
            </section>

            <section class="section-block">
              <div class="section-head">
                <h2 class="section-title section-title--small">
                  待审批
                </h2>
                <NuxtLink
                  :to="`/novels/${project.id}/tasks?tab=approvals`"
                  class="overview__more"
                >
                  全部
                </NuxtLink>
              </div>

              <ul
                v-if="pending.length"
                class="approval-list"
              >
                <li
                  v-for="item in pending.slice(0, 4)"
                  :key="item.id"
                  class="approval-item"
                >
                  <NuxtLink
                    :to="`/novels/${project.id}/tasks?tab=approvals`"
                    class="approval-link"
                  >
                    <div class="approval-meta">
                      <UBadge
                        color="neutral"
                        variant="subtle"
                        size="xs"
                      >
                        {{ APPROVAL_KIND_META[item.kind] }}
                      </UBadge>
                      <span class="approval-time">{{ item.createdAt }}</span>
                    </div>
                    <p class="approval-title">
                      {{ item.title }}
                    </p>
                  </NuxtLink>
                </li>
              </ul>
              <p
                v-else
                class="aside-empty"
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

<style scoped>
.overview__header {
  display: grid;
  gap: 0.6rem;
}

.overview__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.overview__premise {
  max-width: 48rem;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--ui-text-muted);
}

.chapter-list {
  margin-top: 0.35rem;
  border-top: 1px solid var(--ui-border-muted);
}

.chapter-item + .chapter-item {
  border-top: 1px solid var(--ui-border-muted);
}

.chapter-link {
  display: flex;
  gap: 0.75rem;
  padding: 0.85rem 0.45rem;
  border-radius: 0.45rem;
  transition: background-color 0.16s ease;
}

.chapter-link:hover {
  background-color: var(--ui-bg-elevated);
}

.chapter-order {
  flex-shrink: 0;
  width: 1.4rem;
  padding-top: 0.15rem;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

.chapter-main {
  min-width: 0;
  flex: 1;
}

.chapter-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.chapter-title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--ui-text-highlighted);
}

.chapter-summary {
  display: -webkit-box;
  margin-top: 0.3rem;
  overflow: hidden;
  font-size: 0.75rem;
  line-height: 1.65;
  color: var(--ui-text-muted);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.chapter-meta {
  margin-top: 0.35rem;
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

.chapter-chevron {
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
  margin-top: 0.15rem;
  color: var(--ui-text-dimmed);
  transition:
    color 0.16s ease,
    transform 0.16s ease;
}

.chapter-link:hover .chapter-chevron {
  color: var(--ui-primary);
  transform: translateX(2px);
}

.overview__empty {
  margin-top: 0.75rem;
}

.overview__empty-icon {
  width: 1.25rem;
  height: 1.25rem;
}

.overview__empty-action {
  margin-top: 1rem;
}

.overview__aside {
  display: grid;
  gap: 1.5rem;
}

.overview__aside-icon {
  width: 1rem;
  height: 1rem;
  color: var(--ui-text-dimmed);
}

.overview__more {
  font-size: 0.75rem;
  color: var(--ui-primary);
}

.overview__more:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.node-type-list {
  display: grid;
  gap: 0.15rem;
  margin-top: 0.35rem;
}

.node-type-link {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.4rem 0.35rem;
  border-radius: 0.4rem;
  transition: background-color 0.16s ease;
}

.node-type-link:hover {
  background-color: var(--ui-bg-elevated);
}

.node-type-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 0.45rem;
  background-color: var(--ui-bg-muted);
  color: var(--ui-text-muted);
}

.node-type-glyph {
  width: 0.875rem;
  height: 0.875rem;
}

.node-type-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8rem;
  color: var(--ui-text);
}

.node-type-count {
  flex-shrink: 0;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

.approval-list {
  margin-top: 0.35rem;
  border-top: 1px solid var(--ui-border-muted);
}

.approval-item + .approval-item {
  border-top: 1px solid var(--ui-border-muted);
}

.approval-link {
  display: block;
  padding: 0.75rem 0.35rem;
  border-radius: 0.45rem;
  transition: background-color 0.16s ease;
}

.approval-link:hover {
  background-color: var(--ui-bg-elevated);
}

.approval-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.approval-time {
  margin-left: auto;
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.approval-title {
  margin-top: 0.4rem;
  font-size: 0.85rem;
  font-weight: 500;
  line-height: 1.55;
  color: var(--ui-text-highlighted);
}

.aside-empty {
  margin-top: 0.75rem;
  padding: 1.75rem 0;
  font-size: 0.8rem;
  color: var(--ui-text-muted);
  text-align: center;
}
</style>
