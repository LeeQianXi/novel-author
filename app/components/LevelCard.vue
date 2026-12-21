<!-- 展示设定层级。 -->
<script setup lang="ts">
import type { LevelVo } from '~/types/vo'

withDefaults(defineProps<{
  /** 层级。 */
  level: LevelVo
  /** 节点数量。 */
  nodeCount: number
  /** canMigrate。 */
  canMigrate?: boolean
}>(), {
  canMigrate: true
})

const emit = defineEmits<{
  /** 编辑操作。 */
  edit: [level: LevelVo]
  /** migrate。 */
  migrate: [level: LevelVo]
  /** 移除操作。 */
  remove: [level: LevelVo]
}>()
</script>

<template>
  <UPageCard
    :title="level.name"
    :description="level.description ?? undefined"
  >
    <template #header>
      <div class="level-card__head">
        <UBadge
          color="neutral"
          variant="subtle"
          size="xs"
        >
          L{{ level.level }}
        </UBadge>
        <span class="level-card__count">{{ nodeCount }} 个节点</span>
      </div>
    </template>

    <template #footer>
      <div class="level-card__actions">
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

<style scoped>
.level-card__head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.level-card__count {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.level-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}
</style>
