<!-- 提供全局侧栏布局，用于工作台与工作台设置页面。 -->
<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const route = useRoute()

const isSettingRoute = computed(() => route.path === '/setting' || route.path.startsWith('/setting/'))

const openGroups = ref<string[]>(isSettingRoute.value ? ['settings'] : [])

watch(isSettingRoute, (inSettings) => {
  if (inSettings && !openGroups.value.includes('settings')) {
    openGroups.value = [...openGroups.value, 'settings']
  }
})

const items: NavigationMenuItem[] = [
  {
    label: '工作台',
    icon: 'i-lucide-layout-dashboard',
    to: '/',
    exact: true
  },
  {
    label: '任务与审批',
    icon: 'i-lucide-list-checks',
    to: '/tasks'
  },
  {
    label: '工作台设置',
    icon: 'i-lucide-settings',
    type: 'trigger',
    value: 'settings',
    children: [
      { label: '通用', icon: 'i-lucide-sliders-horizontal', to: '/setting', exact: true },
      { label: 'Provider', icon: 'i-lucide-plug', to: '/setting/provider' },
      { label: '向量化', icon: 'i-lucide-binary', to: '/setting/embedding' },
      { label: '模型池', icon: 'i-lucide-cpu', to: '/setting/model-pool' }
    ]
  }
]
</script>

<template>
  <UDashboardGroup
    storage-key="workspace"
    unit="rem"
    class="workspace-layout bg-default"
  >
    <UDashboardSidebar
      id="nav"
      collapsible
      resizable
      :collapsed-size="4"
    >
      <template #header="{ collapsed }">
        <AppBrand :collapsed="collapsed" />
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu
          v-model="openGroups"
          orientation="vertical"
          type="multiple"
          :collapsed="collapsed"
          :items="items"
          tooltip
          popover
        />
      </template>

      <template #footer="{ collapsed }">
        <div
          class="flex w-full"
          :class="collapsed ? 'justify-center' : 'justify-start'"
        >
          <UColorModeButton />
        </div>
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>
</template>
