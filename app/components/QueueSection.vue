<!-- 展示按阶段优先级排序并支持截断展开的队列分区。 -->
<script setup lang="ts">
import { DEFAULT_QUEUE_LIMIT } from '#shared/constants'
import { QUEUE_PHASE_META, QUEUE_PHASE_ORDER } from '~/utils/taskQueue'
import type { QueuePhase } from '#shared/utils/queue'

const props = withDefaults(defineProps<{
  /** 分区标题。 */
  title: string
  /** 分区图标。 */
  icon: string
  /** 补充说明。 */
  hint?: string
  /** 全部条目数。 */
  total: number
  /** 当前已加载的有界条目数。 */
  loadedCount: number
  /** 各阶段条目数。 */
  phaseCounts: Record<QueuePhase, number>
  /** 是否已展开已加载条目。 */
  expanded: boolean
  /** 折叠时保留的条目上限。 */
  limit?: number
  /** 空状态标题。 */
  emptyTitle: string
  /** 空状态补充说明。 */
  emptyText?: string
  /** 加载失败时隐藏空状态，避免与错误提示同时出现。 */
  hasError?: boolean
}>(), {
  hint: '',
  limit: DEFAULT_QUEUE_LIMIT,
  emptyText: '',
  hasError: false
})

const emit = defineEmits<{
  /** 切换展开状态。 */
  toggle: []
}>()

const sortHint = computed(() => QUEUE_PHASE_ORDER.map(phase => QUEUE_PHASE_META[phase].label).join(' > '))
const footerHint = computed(() => {
  if (props.expanded) {
    return props.loadedCount < props.total
      ? `按「${sortHint.value}」排序，已加载前 ${props.loadedCount} 项，共 ${props.total} 项`
      : `已展示全部 ${props.total} 项`
  }
  return `按「${sortHint.value}」排序，仅展示前 ${props.limit} 项`
})
</script>

<template>
  <section class="queue-section">
    <header class="queue-section__head">
      <div class="queue-section__heading">
        <span class="queue-section__icon">
          <UIcon
            :name="icon"
            class="queue-section__icon-glyph"
          />
        </span>
        <div class="queue-section__title-group">
          <div class="queue-section__title-line">
            <h2 class="queue-section__title">
              {{ title }}
            </h2>
            <span class="queue-section__count">{{ total }}</span>
          </div>
          <p
            v-if="hint"
            class="queue-section__hint"
          >
            {{ hint }}
          </p>
        </div>
      </div>

      <div class="queue-section__phases">
        <span
          v-for="phase in QUEUE_PHASE_ORDER"
          :key="phase"
          class="queue-section__phase"
          :data-phase="phase"
        >
          <span class="queue-section__dot" />
          {{ QUEUE_PHASE_META[phase].label }} {{ phaseCounts[phase] }}
        </span>
      </div>
    </header>

    <div
      v-if="total > 0"
      class="queue-section__list"
    >
      <slot />
    </div>

    <div
      v-else-if="!hasError"
      class="queue-section__empty"
    >
      <UIcon
        :name="icon"
        class="queue-section__empty-icon"
      />
      <p class="queue-section__empty-title">
        {{ emptyTitle }}
      </p>
      <p
        v-if="emptyText"
        class="queue-section__empty-text"
      >
        {{ emptyText }}
      </p>
    </div>

    <footer
      v-if="total > limit"
      class="queue-section__footer"
    >
      <span class="queue-section__footer-hint">
        {{ footerHint }}
      </span>
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="expanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        :label="expanded ? '收起' : `展开已加载的 ${loadedCount} 项`"
        @click="emit('toggle')"
      />
    </footer>
  </section>
</template>

<style scoped>
.queue-section {
  display: grid;
  gap: 0.75rem;
}

.queue-section__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.queue-section__heading {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  min-width: 0;
}

.queue-section__icon {
  display: grid;
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  place-items: center;
  border: 1px solid var(--ui-border);
  border-radius: 0.55rem;
  background-color: var(--ui-bg-muted);
  color: var(--ui-text-muted);
}

.queue-section__icon-glyph {
  width: 1rem;
  height: 1rem;
}

.queue-section__title-group {
  min-width: 0;
}

.queue-section__title-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.queue-section__title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ui-text-highlighted);
}

.queue-section__count {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
  font-variant-numeric: tabular-nums;
}

.queue-section__hint {
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--ui-text-muted);
}

.queue-section__phases {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.75rem;
  padding-top: 0.2rem;
}

.queue-section__phase {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.72rem;
  line-height: 1.5;
  color: var(--ui-text-muted);
  font-variant-numeric: tabular-nums;
}

.queue-section__dot {
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 999px;
  background-color: var(--ui-text-dimmed);
}

.queue-section__phase[data-phase="processing"] .queue-section__dot {
  background-color: var(--ui-info);
}

.queue-section__phase[data-phase="queued"] .queue-section__dot {
  background-color: var(--ui-text-dimmed);
}

.queue-section__phase[data-phase="completed"] .queue-section__dot {
  background-color: var(--ui-success);
}

.queue-section__list {
  overflow: hidden;
  border: 1px solid var(--ui-border);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
}

.queue-section__empty {
  display: grid;
  min-height: 13rem;
  padding: 2rem;
  place-items: center;
  align-content: center;
  gap: 0.4rem;
  border: 1px dashed var(--ui-border);
  border-radius: 0.75rem;
  color: var(--ui-text-muted);
  text-align: center;
}

.queue-section__empty-icon {
  width: 1.5rem;
  height: 1.5rem;
  color: var(--ui-text-dimmed);
}

.queue-section__empty-title {
  margin: 0;
  font-size: 0.9rem;
  color: var(--ui-text-highlighted);
}

.queue-section__empty-text {
  margin: 0;
  max-width: 28rem;
  font-size: 0.75rem;
  line-height: 1.7;
  color: var(--ui-text-dimmed);
}

.queue-section__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.queue-section__footer-hint {
  font-size: 0.72rem;
  line-height: 1.6;
  color: var(--ui-text-dimmed);
}
</style>
