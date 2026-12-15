<script setup lang="ts">
import type { NodeType } from '~/types/studio'

defineProps<{
  type: NodeType
  nodeCount: number
}>()

const emit = defineEmits<{ edit: [type: NodeType] }>()
</script>

<template>
  <UPageCard
    :description="type.description ?? undefined"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div class="flex w-full items-center justify-between gap-2">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-elevated text-muted">
          <UIcon
            :name="type.icon"
            class="size-4.5"
          />
        </span>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="xs"
          :aria-label="`编辑类型 ${type.name}`"
          @click="emit('edit', type)"
        />
      </div>
    </template>
    <template #leading>
      <NuxtLink
        :to="`/projects/${type.projectId}/${type.type}`"
        class="rounded outline-none transition hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        {{ type.name }}
      </NuxtLink>
    </template>
    <template #title>
      <div class="flex items-center gap-4 text-xs text-dimmed">
        <code class="mr-auto">{{ type.type }}</code>
      </div>
    </template>
    <div class="flex items-center gap-4 text-xs text-dimmed">
      <span>{{ nodeCount }} 个节点</span>
      <span>{{ type.fields.length }} 个字段</span>
    </div>
  </UPageCard>
</template>
