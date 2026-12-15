<script setup lang="ts">
import type { Task } from '~/types/studio'

defineProps<{ task: Task }>()
</script>

<template>
  <UPageCard
    :title="task.title"
    :description="task.summary"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div class="flex w-full items-center gap-2">
        <UBadge
          color="neutral"
          variant="subtle"
          size="xs"
        >
          {{ task.role }}
        </UBadge>
        <span class="ml-auto text-[11px] text-dimmed">{{ task.updatedAt }}</span>
      </div>
    </template>

    <template #footer>
      <div class="w-full space-y-2">
        <UProgress
          v-if="task.progress"
          :model-value="task.progress"
          size="xs"
        />
        <div class="flex items-center gap-1.5 border-t border-default pt-2 text-[11px] text-dimmed">
          <UIcon
            name="i-lucide-cpu"
            class="size-3.5"
          />
          {{ task.model }}
        </div>
      </div>
    </template>
  </UPageCard>
</template>
