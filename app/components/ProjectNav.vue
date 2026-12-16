<script setup lang="ts">
import { useNovelApprovalsQuery, useNovelNodeTypesQuery } from '~/composables/useStudioQueries'

interface NavItem {
  label: string
  icon: string
  to: string
  exact?: boolean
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
  { label: '层级管理', icon: 'i-lucide-layers', to: `/projects/${props.projectId}/levels` },
  { label: '章节写作', icon: 'i-lucide-pen-line', to: `/projects/${props.projectId}/chapters` }
])

const collabItems = computed<NavItem[]>(() => [
  {
    label: '任务与审批',
    icon: 'i-lucide-list-checks',
    to: `/projects/${props.projectId}/tasks`,
    badge: pendingCount.value
  },
  { label: '模型与角色', icon: 'i-lucide-cpu', to: '/models' }
])

const currentPath = computed(() => route.path.replace(/\/$/, '') || '/')
const nodeRootPath = computed(() => `/projects/${props.projectId}/nodes`)

function isActive(item: NavItem) {
  if (item.exact) {
    return currentPath.value === item.to
  }
  if (item.to === '/models') {
    return currentPath.value === '/models'
  }
  return currentPath.value === item.to || currentPath.value.startsWith(`${item.to}/`)
}

function isNodeTypeActive(typeSlug: string) {
  return currentPath.value === `/projects/${props.projectId}/${typeSlug}`
}
</script>

<template>
  <nav class="space-y-5">
    <div>
      <ul class="space-y-0.5">
        <li
          v-for="item in writingItems"
          :key="item.to"
        >
          <NuxtLink
            :to="item.to"
            class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition"
            :class="isActive(item)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted hover:bg-elevated hover:text-highlighted'"
            @click="emit('navigate')"
          >
            <UIcon
              :name="item.icon"
              class="size-4 shrink-0"
            />
            <span class="truncate">{{ item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div>
      <NuxtLink
        :to="nodeRootPath"
        class="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition"
        :class="currentPath === nodeRootPath
          ? 'bg-primary/10 font-medium text-primary'
          : 'text-muted hover:bg-elevated hover:text-highlighted'"
        @click="emit('navigate')"
      >
        <UIcon
          name="i-lucide-shapes"
          class="size-4 shrink-0"
        />
        <span class="truncate">节点类型</span>
      </NuxtLink>

      <ul class="mt-0.5 space-y-0.5 pl-3">
        <li
          v-for="type in nodeTypes"
          :key="type.id"
        >
          <NuxtLink
            :to="`/projects/${props.projectId}/${type.type}`"
            class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition"
            :class="isNodeTypeActive(type.type)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted hover:bg-elevated hover:text-highlighted'"
            @click="emit('navigate')"
          >
            <UIcon
              :name="type.icon"
              class="size-3.5 shrink-0"
            />
            <span class="truncate">{{ type.name }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <div>
      <ul class="space-y-0.5">
        <li
          v-for="item in collabItems"
          :key="item.to"
        >
          <NuxtLink
            :to="item.to"
            class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition"
            :class="isActive(item)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted hover:bg-elevated hover:text-highlighted'"
            @click="emit('navigate')"
          >
            <UIcon
              :name="item.icon"
              class="size-4 shrink-0"
            />
            <span class="truncate">{{ item.label }}</span>
            <span
              v-if="item.badge"
              class="ml-auto rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning"
            >
              {{ item.badge }}
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
</template>
