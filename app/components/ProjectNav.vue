<!-- 展示项目导航。 -->
<script setup lang="ts">
import { useNovelApprovalsQuery, useNovelNodeTypesQuery } from '~/composables/useStudioQueries'

/** Nav Item的数据结构。 */
interface NavItem {
  /** 显示名称。 */
  label: string
  /** 图标。 */
  icon: string
  /** 目标位置。 */
  to: string
  /** exact。 */
  exact?: boolean
  /** 徽标。 */
  badge?: number
}

const props = defineProps<{ projectId: string }>()
const emit = defineEmits<{ navigate: [] }>()

const route = useRoute()

const nodeTypesQuery = useNovelNodeTypesQuery(() => props.projectId)
const approvalsQuery = useNovelApprovalsQuery(() => props.projectId)
await Promise.all([nodeTypesQuery.refresh(), approvalsQuery.refresh()])
const { data: nodeTypes } = nodeTypesQuery
const { data: approvals } = approvalsQuery

const pendingCount = computed(() => approvals.value.filter(approval => approval.status === 'pending').length)

const writingItems = computed<NavItem[]>(() => [
  { label: '概览', icon: 'i-lucide-layout-dashboard', to: `/projects/${props.projectId}`, exact: true },
  { label: '小说设置', icon: 'i-lucide-settings', to: `/projects/${props.projectId}/settings` },
  { label: '校验规则', icon: 'i-lucide-shield-check', to: `/projects/${props.projectId}/validation-rules` },
  { label: '层级管理', icon: 'i-lucide-layers', to: `/projects/${props.projectId}/levels` },
  { label: '章节写作', icon: 'i-lucide-pen-line', to: `/projects/${props.projectId}/chapters` }
])

const collabItems = computed<NavItem[]>(() => [
  {
    label: '调度管理',
    icon: 'i-lucide-workflow',
    to: `/projects/${props.projectId}/scheduling`
  },
  {
    label: '任务与审批',
    icon: 'i-lucide-list-checks',
    to: `/projects/${props.projectId}/tasks`,
    badge: pendingCount.value
  },
  {
    label: '语义检索',
    icon: 'i-lucide-search',
    to: `/search?project=${props.projectId}`
  },
  { label: '模型与角色', icon: 'i-lucide-cpu', to: '/models' }
])

const currentPath = computed(() => route.path.replace(/\/$/, '') || '/')
const nodeRootPath = computed(() => `/projects/${props.projectId}/nodes`)

/** 判断是否为活跃的。
 * @param item - item
 */
function isActive(item: NavItem) {
  if (item.exact) {
    return currentPath.value === item.to
  }
  if (item.to === '/models') {
    return currentPath.value === '/models'
  }
  if (item.to.startsWith('/search')) {
    return currentPath.value === '/search' && route.query.project === props.projectId
  }
  return currentPath.value === item.to || currentPath.value.startsWith(`${item.to}/`)
}

/** 判断是否为节点 类型 活跃的。
 * @param typeSlug - 类型 Slug
 */
function isNodeTypeActive(typeSlug: string) {
  return currentPath.value === `/projects/${props.projectId}/${typeSlug}`
}
</script>

<template>
  <nav class="project-nav">
    <div class="project-nav__group">
      <ul class="project-nav__list">
        <li
          v-for="item in writingItems"
          :key="item.to"
        >
          <NuxtLink
            :to="item.to"
            class="nav-entry"
            :class="{ 'nav-entry--active': isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
            @click="emit('navigate')"
          >
            <UIcon
              :name="item.icon"
              class="nav-entry__icon"
            />
            <span class="nav-entry__label">{{ item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div class="project-nav__group">
      <NuxtLink
        :to="nodeRootPath"
        class="nav-entry"
        :class="{ 'nav-entry--active': currentPath === nodeRootPath }"
        :aria-current="currentPath === nodeRootPath ? 'page' : undefined"
        @click="emit('navigate')"
      >
        <UIcon
          name="i-lucide-shapes"
          class="nav-entry__icon"
        />
        <span class="nav-entry__label">节点类型</span>
      </NuxtLink>

      <ul class="project-nav__list project-nav__list--nested">
        <li
          v-for="type in nodeTypes"
          :key="type.id"
        >
          <NuxtLink
            :to="`/projects/${props.projectId}/${type.type}`"
            class="nav-entry nav-entry--sub"
            :class="{ 'nav-entry--active': isNodeTypeActive(type.type) }"
            :aria-current="isNodeTypeActive(type.type) ? 'page' : undefined"
            @click="emit('navigate')"
          >
            <UIcon
              :name="type.icon"
              class="nav-entry__icon"
            />
            <span class="nav-entry__label">{{ type.name }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div class="project-nav__group">
      <ul class="project-nav__list">
        <li
          v-for="item in collabItems"
          :key="item.to"
        >
          <NuxtLink
            :to="item.to"
            class="nav-entry"
            :class="{ 'nav-entry--active': isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
            @click="emit('navigate')"
          >
            <UIcon
              :name="item.icon"
              class="nav-entry__icon"
            />
            <span class="nav-entry__label">{{ item.label }}</span>
            <span
              v-if="item.badge"
              class="nav-badge"
            >
              {{ item.badge }}
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
</template>

<style scoped>
.project-nav {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.project-nav__group {
  min-width: 0;
}

.project-nav__list {
  display: grid;
  gap: 0.15rem;
}

.project-nav__list--nested {
  margin-top: 0.2rem;
  padding-left: 0.75rem;
}

.nav-entry {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
  padding: 0.45rem 0.625rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  color: var(--ui-text-muted);
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.nav-entry:hover {
  color: var(--ui-text-highlighted);
  background-color: var(--ui-bg-elevated);
}

.nav-entry--active,
.nav-entry--active:hover {
  color: var(--ui-primary);
  font-weight: 500;
  background-color: color-mix(in oklab, var(--ui-primary) 13%, transparent);
}

.nav-entry--sub {
  gap: 0.5rem;
  padding-top: 0.35rem;
  padding-bottom: 0.35rem;
}

.nav-entry__icon {
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
}

.nav-entry--sub .nav-entry__icon {
  width: 0.875rem;
  height: 0.875rem;
}

.nav-entry__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-badge {
  margin-left: auto;
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  background-color: color-mix(in oklab, var(--ui-warning) 16%, transparent);
  font-size: 0.625rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ui-warning);
}
</style>
