<!-- 展示作品侧栏导航。 -->
<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { useNovelApprovalsQuery, useNovelNodeTypesQuery } from '~/composables/useStudioQueries'

const props = withDefaults(defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 侧栏折叠态。 */
  collapsed?: boolean
}>(), {
  collapsed: false
})

const nodeTypesQuery = useNovelNodeTypesQuery(() => props.projectId)
const approvalsQuery = useNovelApprovalsQuery(() => props.projectId)
await Promise.all([nodeTypesQuery.refresh(), approvalsQuery.refresh()])
const { data: nodeTypes } = nodeTypesQuery
const { data: approvals } = approvalsQuery

const pendingCount = computed(() => approvals.value.filter(approval => approval.status === 'pending').length)

const basePath = computed(() => `/novels/${props.projectId}`)

const items = computed<NavigationMenuItem[]>(() => {
  const base = basePath.value
  return [
    { label: '概览', icon: 'i-lucide-layout-dashboard', to: base, exact: true },
    { label: '章节列表', icon: 'i-lucide-book-open-text', to: `${base}/chapters` },
    {
      label: '设定',
      icon: 'i-lucide-shapes',
      type: 'trigger',
      defaultOpen: true,
      value: 'world',
      children: [
        { label: '作品设置', icon: 'i-lucide-settings', to: `${base}/settings` },
        { label: '层级管理', icon: 'i-lucide-layers', to: `${base}/levels` },
        {
          label: '节点管理',
          icon: 'i-lucide-list-tree',
          to: `${base}/nodes`,
          exact: true,
          children: [
            ...nodeTypes.value.map(type => ({
              label: type.name,
              icon: type.icon,
              to: `${base}/nodes/${type.type}`
            }))
          ]
        },
        { label: '校验规则', icon: 'i-lucide-shield-check', to: `${base}/validation-rules` }
      ]
    },
    {
      label: '协作',
      icon: 'i-lucide-users',
      type: 'trigger',
      value: 'collab',
      children: [
        {
          label: '任务与审批',
          icon: 'i-lucide-list-checks',
          to: `${base}/tasks`,
          ...(pendingCount.value > 0 ? { badge: pendingCount.value } : {})
        },
        { label: '语义检索', icon: 'i-lucide-search', to: `${base}/search` }
      ]
    }
  ]
})
</script>

<template>
  <UNavigationMenu
    orientation="vertical"
    type="multiple"
    :collapsed="collapsed"
    :items="items"
    tooltip
    popover
  />
</template>
