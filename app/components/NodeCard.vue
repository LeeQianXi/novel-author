<script setup lang="ts">
import type { CanonNode, Level, NodeType } from '~/types/studio'
import { getNodeFieldRows } from '~/utils/nodeFields'

const props = defineProps<{
  node: CanonNode
  nodeType?: NodeType
  level?: Level
}>()

const emit = defineEmits<{ edit: [node: CanonNode] }>()

const fieldRows = computed(() => getNodeFieldRows(props.nodeType, props.node))
</script>

<template>
  <UPageCard
    :description="node.description ?? undefined"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div class="flex w-full items-center justify-between gap-2">
        <UBadge
          v-if="level"
          color="neutral"
          variant="subtle"
          size="xs"
          class="shrink-0"
        >
          {{ level.name }} · L{{ level.level }}
        </UBadge>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="xs"
          class="ml-auto"
          :aria-label="`编辑节点 ${node.name}`"
          @click="emit('edit', node)"
        />
      </div>
    </template>

    <template #title>
      <span class="font-serif text-lg">{{ node.name }}</span>
    </template>

    <template
      v-if="fieldRows.length"
      #footer
    >
      <dl
        class="w-full space-y-1.5"
      >
        <div
          v-for="field in fieldRows"
          :key="field.key"
          class="flex items-start gap-2 text-xs"
        >
          <dt class="w-16 shrink-0 text-dimmed">
            {{ field.label }}
          </dt>
          <dd class="text-default">
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </template>
  </UPageCard>
</template>
