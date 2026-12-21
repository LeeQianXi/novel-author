<!-- 展示任务状态与结果。 -->
<script setup lang="ts">
import type { TaskVo } from '~/types/vo'

defineProps<{ task: TaskVo }>()
</script>

<template>
  <UPageCard
    :title="task.title"
    :description="task.summary"
    :ui="{ header: 'card-header' }"
  >
    <template #header>
      <div class="task-card__head">
        <UBadge
          :color="TASK_STATUS_META[task.status].color"
          variant="subtle"
          size="xs"
        >
          {{ TASK_STATUS_META[task.status].label }}
        </UBadge>
        <span class="task-card__time">{{ task.updatedAtLabel }}</span>
      </div>
    </template>

    <template #footer>
      <div class="task-card__footer">
        <UProgress
          v-if="task.progress"
          :model-value="task.progress"
          size="xs"
        />
      </div>
    </template>
  </UPageCard>
</template>

<style scoped>
.task-card__head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.task-card__time {
  margin-left: auto;
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.task-card__footer {
  display: grid;
  gap: 0.5rem;
  width: 100%;
}
</style>
