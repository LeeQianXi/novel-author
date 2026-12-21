<!-- 展示节点类型。 -->
<script setup lang="ts">
import type { NodeType } from '~/types/studio'

const props = defineProps<{
  /** 类型。 */
  type: NodeType
  /** 节点数量。 */
  nodeCount: number
  /** canMoveUp。 */
  canMoveUp?: boolean
  /** canMoveDown。 */
  canMoveDown?: boolean
  /** 移动状态。 */
  moving?: boolean
}>()

const emit = defineEmits<{
  /** 编辑操作。 */
  edit: [type: NodeType]
  /** 移动操作。 */
  move: [direction: 'up' | 'down']
}>()
</script>

<template>
  <UPageCard
    :description="type.description ?? undefined"
    :ui="{ header: 'card-header' }"
  >
    <template #header>
      <div class="node-type-card__head">
        <span class="node-type-card__icon">
          <UIcon
            :name="type.icon"
            class="node-type-card__glyph"
          />
        </span>
        <div class="flex items-center gap-1">
          <UButton
            icon="i-lucide-chevron-up"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="`上移类型 ${props.type.name}`"
            title="上移"
            :disabled="!props.canMoveUp || props.moving"
            @click="emit('move', 'up')"
          />
          <UButton
            icon="i-lucide-chevron-down"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="`下移类型 ${props.type.name}`"
            title="下移"
            :disabled="!props.canMoveDown || props.moving"
            @click="emit('move', 'down')"
          />
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="`编辑类型 ${props.type.name}`"
            @click="emit('edit', type)"
          />
        </div>
      </div>
    </template>
    <template #leading>
      <NuxtLink
        :to="`/novels/${type.projectId}/nodes/${type.type}`"
        class="node-type-card__link"
      >
        {{ type.name }}
      </NuxtLink>
    </template>
    <template #title>
      <div class="node-type-card__code">
        <code>{{ type.type }}</code>
      </div>
    </template>
    <div class="node-type-card__meta">
      <span>{{ nodeCount }} 个节点</span>
      <span>{{ type.fields.length }} 个字段</span>
    </div>
  </UPageCard>
</template>

<style scoped>
.node-type-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  width: 100%;
}

.node-type-card__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.5rem;
  background-color: var(--ui-bg-muted);
  color: var(--ui-text-muted);
}

.node-type-card__glyph {
  width: 1.125rem;
  height: 1.125rem;
}

.node-type-card__link {
  border-radius: 0.25rem;
  outline: none;
  transition: color 0.16s ease;
}

.node-type-card__link:hover {
  color: var(--ui-primary);
}

.node-type-card__link:focus-visible {
  box-shadow: 0 0 0 2px color-mix(in oklab, var(--ui-primary) 40%, transparent);
}

.node-type-card__code {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.node-type-card__code code {
  margin-right: auto;
}

.node-type-card__meta {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}
</style>
