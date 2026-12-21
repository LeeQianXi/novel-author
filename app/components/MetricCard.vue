<!-- 展示统计指标。 -->
<script setup lang="ts">
defineProps<{
  /** 显示名称。 */
  label: string
  /** 值。 */
  value: string
  /** 图标。 */
  icon?: string
}>()
</script>

<template>
  <div class="metric">
    <div class="metric__label">
      <span>{{ label }}</span>
      <UIcon
        v-if="icon"
        :name="icon"
        class="metric__icon"
      />
    </div>

    <p class="metric__value">
      {{ value }}
    </p>
  </div>
</template>

<style scoped>
.metric {
  min-width: 0;
  padding-top: 0.75rem;
  border-top: 1px solid var(--ui-border);
}

.metric__label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
}

.metric__icon {
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
  color: var(--ui-text-dimmed);
}

.metric__value {
  margin-top: 0.4rem;
  font-family: var(--font-serif);
  font-size: 1.35rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ui-text-highlighted);
  font-variant-numeric: tabular-nums;
}
</style>
