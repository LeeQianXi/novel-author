<script setup lang="ts">
import type { Level } from '~/types/studio'

withDefaults(defineProps<{
  level: Level
  nodeCount: number
  canMigrate?: boolean
}>(), {
  canMigrate: true
})

const emit = defineEmits<{
  edit: [level: Level]
  migrate: [level: Level]
  remove: [level: Level]
}>()
</script>

<template>
  <UPageCard
    :title="level.name"
    :description="level.description ?? undefined"
  >
    <template #header>
      <div class="flex w-full items-center gap-2">
        <UBadge
          color="neutral"
          variant="subtle"
          size="xs"
        >
          L{{ level.level }}
        </UBadge>
        <span class="text-xs text-dimmed">{{ nodeCount }} 个节点</span>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center gap-1">
        <UButton
          label="编辑"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="emit('edit', level)"
        />
        <UButton
          label="迁移节点"
          color="neutral"
          variant="ghost"
          size="xs"
          :disabled="nodeCount === 0 || !canMigrate"
          @click="emit('migrate', level)"
        />
        <UButton
          label="删除"
          color="error"
          variant="ghost"
          size="xs"
          @click="emit('remove', level)"
        />
      </div>
    </template>
  </UPageCard>
</template>
