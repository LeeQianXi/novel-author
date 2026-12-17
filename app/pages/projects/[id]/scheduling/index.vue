<!-- 展示角色调度视图。 -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SchedulingMember } from '~/types/scheduling'
import {
  useNovelGoalsQuery,
  useModelsQuery,
  useSchedulingQuery,
  useSchedulingSharedQuery
} from '~/composables/useStudioQueries'
import { formatWordCount, PROJECT_GENRE_LABELS, PROJECT_STATUS_META } from '~/utils/studio'

useHead({ title: '调度管理' })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const projectId = computed(() => String(route.params.id))

const schedulingQuery = useSchedulingQuery(projectId)
const sharedQuery = useSchedulingSharedQuery(projectId)
const modelsQuery = useModelsQuery()
const goalsQuery = useNovelGoalsQuery(projectId)
await Promise.all([
  schedulingQuery.refresh(),
  sharedQuery.refresh(),
  modelsQuery.refresh(),
  goalsQuery.refresh()
])

const { data: scheduling } = schedulingQuery
const { data: shared } = sharedQuery
const { data: models } = modelsQuery
const { data: goalsData } = goalsQuery

const members = computed(() => scheduling.value.members)
const leader = computed(() => members.value.find(member => member.id === scheduling.value.leaderId)
  ?? members.value.find(member => member.kind === 'leader')
  ?? null)
const agents = computed(() => members.value.filter(member => member.id !== leader.value?.id))
const modelOptions = computed(() => models.value
  .filter(model => !model.caps.includes('Embedding'))
  .map(model => ({
    label: `${model.name} · ${model.provider}`,
    value: model.id
  })))
const sharedStatusMeta = computed(() => PROJECT_STATUS_META[shared.value.status])
const sharedGenreLabel = computed(() => shared.value.genre
  ? PROJECT_GENRE_LABELS[shared.value.genre]
  : '—')
const goals = computed(() => goalsData.value.goals)
const currentGoal = computed(() => goals.value.at(-1) ?? null)

const stats = computed(() => [
  {
    label: '成员',
    value: String(members.value.length),
    icon: 'i-lucide-users'
  },
  {
    label: '执行中',
    value: String(members.value.filter(member => member.status === 'running').length),
    icon: 'i-lucide-play'
  },
  {
    label: '等待人工',
    value: String(members.value.filter(member => member.status === 'waiting').length),
    icon: 'i-lucide-hand'
  },
  {
    label: '已暂停',
    value: String(members.value.filter(member => member.status === 'paused').length),
    icon: 'i-lucide-pause'
  }
])

const savingMemberId = ref<string | null>(null)
const graphEl = ref<HTMLElement | null>(null)
const graphSize = ref({ width: 0, height: 0 })
const linkPaths = ref<Array<{ id: string, status: SchedulingMember['status'], d: string }>>([])
let graphObserver: ResizeObserver | null = null

/** measureLinks。 */
function measureLinks() {
  const container = graphEl.value
  if (!container) {
    return
  }
  const containerRect = container.getBoundingClientRect()
  graphSize.value = {
    width: containerRect.width,
    height: containerRect.height
  }
  const leaderId = leader.value?.id
  const leaderEl = leaderId
    ? container.querySelector<HTMLElement>(`[data-member-id="${leaderId}"]`)
    : null
  if (!leaderEl) {
    linkPaths.value = []
    return
  }
  const leaderRect = leaderEl.getBoundingClientRect()
  const startX = leaderRect.left + leaderRect.width / 2 - containerRect.left
  const startY = leaderRect.bottom - containerRect.top
  const paths: typeof linkPaths.value = []
  for (const member of agents.value) {
    const target = container.querySelector<HTMLElement>(`[data-member-id="${member.id}"]`)
    if (!target) {
      continue
    }
    const targetRect = target.getBoundingClientRect()
    const endX = targetRect.left + targetRect.width / 2 - containerRect.left
    const endY = targetRect.top - containerRect.top
    const bendY = startY + Math.max(24, (endY - startY) * 0.45)
    paths.push({
      id: `${leaderId}->${member.id}`,
      status: member.status,
      d: `M ${startX} ${startY} C ${startX} ${bendY}, ${endX} ${bendY}, ${endX} ${endY}`
    })
  }
  linkPaths.value = paths
}

watch(members, () => {
  void nextTick(measureLinks)
}, { deep: true })

onMounted(() => {
  void nextTick(measureLinks)
  if (graphEl.value) {
    graphObserver = new ResizeObserver(measureLinks)
    graphObserver.observe(graphEl.value)
  }
})

onBeforeUnmount(() => {
  graphObserver?.disconnect()
})

/** 打开成员。
 * @param member - 成员
 */
async function openMember(member: SchedulingMember) {
  await router.push(`/projects/${projectId.value}/scheduling/${member.id}`)
}

/** 切换成员 模型。
 * @param memberId - 成员 ID
 * @param model - 模型
 */
async function changeMemberModel(memberId: string, model: string) {
  if (savingMemberId.value) {
    return
  }
  savingMemberId.value = memberId
  try {
    await $fetch(`/api/novels/${projectId.value}/scheduling/${memberId}`, {
      method: 'PATCH',
      body: { model }
    })
    await schedulingQuery.refresh()
    toast.add({
      title: '成员模型已切换',
      description: '已同步到角色绑定的主模型。',
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '切换模型失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    savingMemberId.value = null
  }
}

/** 切换leader 模型。
 * @param model - 模型
 */
function changeLeaderModel(model: string) {
  if (leader.value) {
    void changeMemberModel(leader.value.id, model)
  }
}
</script>

<template>
  <UDashboardPanel id="scheduling-panel">
    <template #header>
      <UDashboardNavbar title="调度管理">
        <template #right>
          <UBadge
            color="success"
            variant="subtle"
            label="数据库"
          />
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-cpu"
            label="模型与角色"
            to="/models"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="page-stack">
        <div class="metric-grid">
          <MetricCard
            v-for="stat in stats"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
            :icon="stat.icon"
          />
        </div>

        <div class="scheduling-layout">
          <section class="scheduling-panel">
            <header class="scheduling-panel__header">
              <h2 class="scheduling-panel__title">
                成员调度图
              </h2>
            </header>

            <div
              v-if="members.length"
              ref="graphEl"
              class="scheduling-graph"
            >
              <div class="scheduling-graph__leader">
                <SchedulingMemberCard
                  v-if="leader"
                  :member="leader"
                  :model-options="modelOptions"
                  :busy="savingMemberId === leader?.id"
                  @open="openMember(leader)"
                  @model-change="changeLeaderModel"
                />
              </div>

              <svg
                v-if="linkPaths.length"
                class="scheduling-graph__arrows"
                :viewBox="`0 0 ${Math.max(graphSize.width, 1)} ${Math.max(graphSize.height, 1)}`"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="scheduling-arrowhead"
                    viewBox="0 0 8 8"
                    ref-x="7"
                    ref-y="4"
                    marker-width="7"
                    marker-height="7"
                    orient="auto"
                  >
                    <path
                      d="M 0 0 L 8 4 L 0 8 z"
                      fill="var(--ui-border-accented)"
                    />
                  </marker>
                </defs>
                <path
                  v-for="link in linkPaths"
                  :key="link.id"
                  :d="link.d"
                  class="scheduling-link"
                  :class="`scheduling-link--${link.status}`"
                  marker-end="url(#scheduling-arrowhead)"
                />
              </svg>

              <div class="scheduling-graph__agents">
                <SchedulingMemberCard
                  v-for="member in agents"
                  :key="member.id"
                  :member="member"
                  :model-options="modelOptions"
                  :busy="savingMemberId === member.id"
                  @open="openMember(member)"
                  @model-change="model => changeMemberModel(member.id, model)"
                />
              </div>
            </div>

            <div
              v-else
              class="scheduling-empty"
            >
              <UIcon
                name="i-lucide-network"
                class="scheduling-empty__icon"
              />
              <p>暂无可调度的成员</p>
            </div>
          </section>

          <aside class="shared-board">
            <header class="shared-board__header">
              <h2 class="shared-board__title">
                共享公告板
              </h2>
              <UBadge
                color="neutral"
                variant="subtle"
                size="xs"
              >
                不含正文
              </UBadge>
            </header>

            <section class="shared-board__section">
              <h3 class="shared-board__section-title">
                最近工单
              </h3>
              <template v-if="currentGoal">
                <h4 class="shared-board__goal-title">
                  {{ currentGoal.title }}
                </h4>
                <p class="shared-board__premise">
                  {{ currentGoal.description }}
                </p>
                <p
                  v-if="currentGoal.chapterId"
                  class="shared-board__goal-meta"
                >
                  关联章节 #{{ currentGoal.chapterId }}
                </p>
              </template>
              <p
                v-else
                class="shared-board__premise"
              >
                尚无工单
              </p>
            </section>

            <section class="shared-board__section">
              <h3 class="shared-board__section-title">
                作品
              </h3>
              <dl class="shared-board__stats">
                <div>
                  <dt>名称</dt>
                  <dd>{{ shared.title }}</dd>
                </div>
                <div>
                  <dt>类型</dt>
                  <dd>{{ sharedGenreLabel }}</dd>
                </div>
                <div>
                  <dt>状态</dt>
                  <dd>
                    <UBadge
                      :color="sharedStatusMeta.color"
                      variant="subtle"
                      size="xs"
                    >
                      {{ sharedStatusMeta.label }}
                    </UBadge>
                  </dd>
                </div>
                <div>
                  <dt>章节</dt>
                  <dd>{{ shared.chapterCount }} 章 · {{ shared.volumeCount }} 卷</dd>
                </div>
                <div>
                  <dt>字数</dt>
                  <dd>
                    {{ formatWordCount(shared.wordCount) }}
                    <template v-if="shared.targetWords">
                      / {{ formatWordCount(shared.targetWords) }}
                    </template>
                  </dd>
                </div>
              </dl>
            </section>

            <section class="shared-board__section">
              <h3 class="shared-board__section-title">
                世界观
              </h3>
              <dl class="shared-board__stats">
                <div>
                  <dt>节点</dt>
                  <dd>{{ shared.nodeCount }}</dd>
                </div>
                <div>
                  <dt>节点类型</dt>
                  <dd>{{ shared.nodeTypeCount }}</dd>
                </div>
                <div>
                  <dt>层级</dt>
                  <dd>{{ shared.levelCount }}</dd>
                </div>
                <div>
                  <dt>校验规则</dt>
                  <dd>{{ shared.validationRuleCount }}</dd>
                </div>
              </dl>
            </section>

            <section class="shared-board__section">
              <h3 class="shared-board__section-title">
                作品前提
              </h3>
              <p class="shared-board__premise">
                {{ shared.premise || '—' }}
              </p>
            </section>
          </aside>
        </div>
      </div>
    </template>
  </UDashboardPanel>
</template>

<style scoped>
.scheduling-layout {
  display: grid;
  gap: 1rem;
  align-items: start;
}

@media (min-width: 1180px) {
  .scheduling-layout {
    grid-template-columns: minmax(0, 1fr) minmax(16rem, 20rem);
  }
}

.scheduling-panel {
  display: grid;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.875rem;
  background-color: var(--ui-bg-muted);
}

.scheduling-panel__header {
  display: flex;
  align-items: center;
}

.scheduling-panel__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.scheduling-graph {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 48rem;
  margin-inline: auto;
  padding: 0.25rem;
}

.scheduling-graph :deep(.scheduling-member) {
  position: relative;
  z-index: 1;
}

.scheduling-graph__leader {
  display: flex;
  justify-content: center;
}

.scheduling-graph__leader > :deep(.scheduling-member) {
  width: min(100%, 22rem);
}

.scheduling-graph__arrows {
  position: absolute;
  inset: 0;
  z-index: 0;
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.scheduling-link {
  fill: none;
  stroke: var(--ui-border-accented);
  stroke-linecap: round;
  stroke-width: 1.5;
  transition:
    stroke 0.2s ease,
    opacity 0.2s ease;
}

.scheduling-link--running {
  stroke: var(--ui-info);
}

.scheduling-link--waiting {
  stroke: var(--ui-warning);
  stroke-dasharray: 5 4;
}

.scheduling-link--paused {
  stroke: var(--ui-border);
  stroke-dasharray: 3 4;
  opacity: 0.65;
}

.scheduling-link--idle,
.scheduling-link--error {
  opacity: 0.8;
}

.scheduling-graph__agents {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  align-items: start;
  gap: 0.75rem;
  margin-top: 3.25rem;
}

.scheduling-empty {
  display: grid;
  min-height: 14rem;
  padding: 2rem;
  place-items: center;
  color: var(--ui-text-dimmed);
}

.scheduling-empty__icon {
  width: 2rem;
  height: 2rem;
  margin-bottom: 0.5rem;
}

.shared-board {
  display: grid;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.875rem;
  background-color: var(--ui-bg-muted);
}

@media (min-width: 1180px) {
  .shared-board {
    position: sticky;
    top: 1rem;
  }
}

.shared-board__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.shared-board__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.shared-board__section {
  display: grid;
  gap: 0.5rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--ui-border-muted);
}

.shared-board__section-title {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--ui-text-dimmed);
}

.shared-board__stats {
  display: grid;
  gap: 0.45rem;
  margin: 0;
}

.shared-board__stats > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
}

.shared-board__stats dt {
  flex: 0 0 auto;
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.shared-board__stats dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
  text-align: right;
}

.shared-board__premise {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--ui-text-muted);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
}

.shared-board__goal-title {
  margin: 0 0 0.35rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.shared-board__goal-meta {
  margin: 0.35rem 0 0;
  font-size: 0.68rem;
  color: var(--ui-text-dimmed);
}
</style>
