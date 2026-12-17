<!-- 展示设定节点。 -->
<script setup lang="ts">
import type { CanonNode, Level, NodeType } from '~/types/studio'
import { getNodeFieldRows } from '~/utils/nodeFields'

const props = defineProps<{
  /** 节点。 */
  node: CanonNode
  /** 节点类型。 */
  nodeType?: NodeType
  /** 层级。 */
  level?: Level
}>()

const emit = defineEmits<{ edit: [node: CanonNode] }>()

const fieldRows = computed(() => getNodeFieldRows(props.nodeType, props.node))
</script>

<template>
  <UPageCard
    :description="node.description ?? undefined"
    :ui="{ header: 'card-header' }"
  >
    <template #header>
      <div class="node-card__head">
        <UBadge
          v-if="level"
          color="neutral"
          variant="subtle"
          size="xs"
        >
          {{ level.name }} · L{{ level.level }}
        </UBadge>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="xs"
          class="node-card__edit"
          :aria-label="`编辑节点 ${node.name}`"
          @click="emit('edit', node)"
        />
      </div>
    </template>

    <template #title>
      <span class="node-card__title">{{ node.name }}</span>
    </template>

    <template
      v-if="fieldRows.length"
      #footer
    >
      <dl
        class="node-card__fields"
      >
        <div
          v-for="field in fieldRows"
          :key="field.key"
          class="node-card__field"
        >
          <dt class="node-card__term">
            {{ field.label }}
          </dt>
          <dd class="node-card__value">
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </template>
  </UPageCard>
</template>

<style scoped>
.node-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  width: 100%;
}

.node-card__edit {
  margin-left: auto;
}

.node-card__title {
  font-family: var(--font-serif);
  font-size: 1.125rem;
}

.node-card__fields {
  display: grid;
  gap: 0.375rem;
  width: 100%;
}

.node-card__field {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.75rem;
  line-height: 1.6;
}

.node-card__term {
  flex-shrink: 0;
  width: 4rem;
  color: var(--ui-text-dimmed);
}

.node-card__value {
  min-width: 0;
  color: var(--ui-text);
}
</style>
