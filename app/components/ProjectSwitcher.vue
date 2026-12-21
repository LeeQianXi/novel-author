<!-- 切换小说项目。 -->
<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { Project } from '~/types/studio'
import { PROJECT_GENRE_LABELS, PROJECT_STATUS_META } from '~/utils/studio'

const props = defineProps<{
  /** 项目。 */
  project: Project
  /** 项目列表。 */
  projects: Project[]
  /** 侧栏折叠态。 */
  collapsed?: boolean
}>()

const projectMenuItems = computed<DropdownMenuItem[]>(() => [
  ...props.projects.map(item => ({
    label: item.title,
    to: `/novels/${item.id}`,
    icon: item.id === props.project.id ? 'i-lucide-check' : 'i-lucide-book-open'
  })),
  { type: 'separator' },
  { label: '返回工作台', icon: 'i-lucide-arrow-left', to: '/' }
])
</script>

<template>
  <UDropdownMenu
    :items="projectMenuItems"
    :content="{ align: 'start' }"
    class="w-full"
  >
    <UButton
      color="neutral"
      variant="outline"
      :block="!collapsed"
      :square="collapsed"
      :aria-label="collapsed ? project.title : undefined"
      :ui="{ base: collapsed ? 'size-8 justify-center p-0' : 'h-auto items-center gap-2.5 px-2.5 py-2 text-left' }"
    >
      <template #leading>
        <BookCover
          :project="project"
          size="sm"
          compact
        />
      </template>
      <span
        v-if="!collapsed"
        class="min-w-0 flex-1"
      >
        <span class="block truncate text-sm font-medium text-highlighted">{{ project.title }}</span>
        <span class="block truncate text-[11px] text-dimmed">{{ PROJECT_GENRE_LABELS[project.genre] }} · {{ PROJECT_STATUS_META[project.status].label }}</span>
      </span>
      <template #trailing>
        <UIcon
          v-if="!collapsed"
          name="i-lucide-chevrons-up-down"
          class="size-3.5 shrink-0 text-dimmed"
        />
      </template>
    </UButton>
  </UDropdownMenu>
</template>
