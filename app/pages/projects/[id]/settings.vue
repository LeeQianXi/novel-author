<!-- 管理小说项目设置。 -->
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
  PROJECT_GENRE_LABELS,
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
      <div class="page-stack">
        <section class="page-intro">
          <div class="page-intro__body">
            <h2 class="page-intro__title">
              设置说明
            </h2>
            <p class="page-intro__lead">
              这里展示作品当前的完整设置。点击「编辑设置」可以修改基本信息、写作目标和封面；卷在下方单独管理。
            </p>
            <p class="page-intro__hint">
              修改后会同步到工作台、项目概览和侧边栏；卷序号按顺序自动生成，重命名卷会同步章节，已有章节的卷需先迁移章节才能删除。
            </p>
          </div>
        </section>

        <section>
          <div class="section-head">
            <h2 class="section-title settings-detail__title">
              作品详情
            </h2>
            <UButton
              icon="i-lucide-pencil"
              label="编辑设置"
              @click="editOpen = true"
            />
          </div>

          <div class="settings-detail">
            <dl class="detail-grid">
              <div class="detail-item">
                <dt class="detail-term">
                  作品名称
                </dt>
                <dd class="detail-value detail-value--strong">
                  {{ project.title }}
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  类型
                </dt>
                <dd class="detail-value">
                  {{ PROJECT_GENRE_LABELS[project.genre] }}
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  状态
                </dt>
                <dd class="detail-badge">
                  <UBadge
                    :color="PROJECT_STATUS_META[project.status].color"
                    variant="subtle"
                    size="sm"
                  >
                    {{ PROJECT_STATUS_META[project.status].label }}
                  </UBadge>
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  目标字数
                </dt>
                <dd class="detail-value">
                  {{ formatWordCount(project.targetWords) }}
                </dd>
              </div>
              <div class="detail-item">
                <dt class="detail-term">
                  封面色
                </dt>
                <dd class="detail-cover">
                  <span
                    class="detail-swatch"
                    :class="COVER_CLASS[project.cover]"
                  />
                  {{ COVER_LABEL[project.cover] }}
                </dd>
              </div>
              <div class="detail-item detail-item--wide">
                <dt class="detail-term">
                  一句话简介
                </dt>
                <dd class="detail-value detail-value--preline">
                  {{ project.premise || '—' }}
                </dd>
              </div>
            </dl>

            <BookCover
              :project="project"
              size="lg"
              class="settings-cover"
            />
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

<style scoped>
.settings-detail__title {
  font-size: 1.25rem;
}

.settings-detail {
  display: grid;
  gap: 2rem;
}

@media (min-width: 1024px) {
  .settings-detail {
    grid-template-columns: minmax(0, 3fr) minmax(16rem, 1fr);
    align-items: start;
  }
}

.detail-grid {
  display: grid;
  gap: 1rem 1.5rem;
}

@media (min-width: 640px) {
  .detail-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.detail-item--wide {
  grid-column: 1 / -1;
}

.detail-term {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.detail-value,
.detail-badge,
.detail-cover {
  margin-top: 0.3rem;
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--ui-text);
}

.detail-value--strong {
  font-weight: 500;
  color: var(--ui-text-highlighted);
  overflow-wrap: anywhere;
}

.detail-value--preline {
  white-space: pre-line;
}

.detail-cover {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.detail-swatch {
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
  border-radius: 0.3rem;
}

.settings-cover {
  width: 10.5rem;
  max-width: 100%;
  justify-self: start;
}
</style>
