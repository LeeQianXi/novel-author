<script setup lang="ts">
interface NavItem {
  label: string
  icon: string
  to: string
  exact?: boolean
  badge?: number
}

interface NavSection {
  label: string
  items: NavItem[]
}

const props = defineProps<{ projectId: string }>()
const emit = defineEmits<{ navigate: [] }>()

const store = useStudioStore()
const route = useRoute()

const sections = computed<NavSection[]>(() => [
  {
    label: '写作',
    items: [
      { label: '概览', icon: 'i-lucide-layout-dashboard', to: `/projects/${props.projectId}`, exact: true },
      { label: '章节写作', icon: 'i-lucide-pen-line', to: `/projects/${props.projectId}/editor` }
    ]
  },
  {
    label: '世界',
    items: [
      { label: '正典图谱', icon: 'i-lucide-network', to: `/projects/${props.projectId}/canon` },
      { label: '设定与人物', icon: 'i-lucide-users', to: `/projects/${props.projectId}/world` },
      { label: '地图', icon: 'i-lucide-map', to: `/projects/${props.projectId}/map` }
    ]
  },
  {
    label: '协作',
    items: [
      {
        label: '任务与审批',
        icon: 'i-lucide-list-checks',
        to: `/projects/${props.projectId}/tasks`,
        badge: store.pendingApprovalCount(props.projectId)
      },
      { label: '模型与角色', icon: 'i-lucide-cpu', to: '/models' }
    ]
  }
])

const currentPath = computed(() => route.path.replace(/\/$/, '') || '/')

function isActive(item: NavItem) {
  if (item.exact) {
    return currentPath.value === item.to
  }
  if (item.to === '/models') {
    return currentPath.value === '/models'
  }
  return currentPath.value === item.to || currentPath.value.startsWith(`${item.to}/`)
}
</script>

<template>
  <nav class="space-y-5">
    <div
      v-for="section in sections"
      :key="section.label"
    >
      <p class="px-2.5 pb-1.5 text-[11px] font-medium tracking-[0.18em] text-dimmed">
        {{ section.label }}
      </p>
      <ul class="space-y-0.5">
        <li
          v-for="item in section.items"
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
