<script setup lang="ts">
import type { Project } from '~/types/studio'
import { COVER_CLASS, formatWordCount, PROJECT_STATUS_META } from '~/utils/studio'

const props = defineProps<{ project: Project }>()

const progress = computed(() => Math.min(100, Math.round(props.project.wordCount / props.project.targetWords * 100)))
</script>

<template>
  <UPageCard
    :to="`/projects/${project.id}`"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div :class="['relative h-24 overflow-hidden rounded-lg p-3', COVER_CLASS[project.cover]]">
        <div class="flex items-start justify-between gap-2">
          <UBadge
            :color="PROJECT_STATUS_META[project.status].color"
            variant="solid"
            size="sm"
          >
            {{ PROJECT_STATUS_META[project.status].label }}
          </UBadge>
          <span class="text-xs font-medium tracking-wide text-default/70">{{ project.genre }}</span>
        </div>
      </div>
    </template>

    <template #title>
      <span class="font-serif text-xl tracking-wide">{{ project.title }}</span>
    </template>

    <template #description>
      <span class="line-clamp-2 text-sm leading-6">{{ project.premise }}</span>
    </template>

    <div class="w-full space-y-2">
      <div class="flex items-center justify-between text-xs">
        <span class="text-dimmed">{{ formatWordCount(project.wordCount) }} / {{ formatWordCount(project.targetWords) }}</span>
        <span class="text-dimmed">{{ progress }}%</span>
      </div>
      <UProgress
        :model-value="progress"
        size="xs"
      />
      <div class="flex items-center gap-4 border-t border-default pt-3 text-xs text-dimmed">
        <span class="flex items-center gap-1">
          <UIcon
            name="i-lucide-file-text"
            class="size-3.5"
          />
          {{ project.chapterCount }} 章
        </span>
        <span class="flex items-center gap-1">
          <UIcon
            name="i-lucide-clock"
            class="size-3.5"
          />
          {{ project.updatedAt }}
        </span>
        <UIcon
          name="i-lucide-arrow-right"
          class="ml-auto size-4"
        />
      </div>
    </div>
  </UPageCard>
</template>
