<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { Project } from '~/types/studio'
import { COVER_CLASS, PROJECT_STATUS_META } from '~/utils/studio'

const props = defineProps<{
  project: Project
  projects: Project[]
}>()

const projectMenuItems = computed<DropdownMenuItem[]>(() => [
  ...props.projects.map(item => ({
    label: item.title,
    to: `/projects/${item.id}`,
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
      block
      :ui="{ base: 'h-auto items-center gap-2.5 px-2.5 py-2 text-left' }"
    >
      <template #leading>
        <span
          :class="['grid size-8 shrink-0 place-items-center rounded-md font-serif text-sm font-semibold text-highlighted', COVER_CLASS[project.cover]]"
        >
          {{ project.title.slice(0, 1) }}
        </span>
      </template>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-medium text-highlighted">{{ project.title }}</span>
        <span class="block truncate text-[11px] text-dimmed">{{ project.genre }} · {{ PROJECT_STATUS_META[project.status].label }}</span>
      </span>
      <template #trailing>
        <UIcon
          name="i-lucide-chevrons-up-down"
          class="size-3.5 shrink-0 text-dimmed"
        />
      </template>
    </UButton>
  </UDropdownMenu>
</template>
