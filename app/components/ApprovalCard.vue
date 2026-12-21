<!-- 以布局行展示审批内容并接收审批决定。 -->
<script setup lang="ts">
import type { ApprovalVo } from '~/types/vo'
import { QUEUE_PHASE_META } from '~/utils/taskQueue'
import type { QueuePhase } from '#shared/utils/queue'

const props = defineProps<{
  /** 审批条目。 */
  item: ApprovalVo
  /** 全局视图显示的作品名称。 */
  novelTitle?: string
  /** 全局视图跳转的作品任务页地址。 */
  novelTo?: string
  /** 展示用的队列阶段。 */
  phase?: QueuePhase
  /** 正在进行的检查队列操作。 */
  busyAction?: 'retry' | 'cancel' | null
  /** 正在提交的审批决定。 */
  deciding?: ApprovalDecision | null
}>()

const emit = defineEmits<{
  /** 提交用户审批决定。 */
  decide: [decision: ApprovalDecision]
  /** 重试受阻的检查。 */
  retry: []
  /** 取消检查队列中的审批。 */
  cancel: []
}>()

const phaseMeta = computed(() => props.phase ? QUEUE_PHASE_META[props.phase] : null)
const canRetry = computed(() => props.item.status === 'blocked')
const canCancel = computed(() => (
  props.item.status === 'queued'
  || props.item.status === 'running'
  || props.item.status === 'blocked'
))
</script>

<template>
  <article
    class="approval-row"
    :data-phase="phase"
  >
    <div class="approval-row__head">
      <div class="approval-row__title-line">
        <h3 class="approval-row__title">
          {{ item.title }}
        </h3>
        <UBadge
          :color="APPROVAL_STATUS_META[item.status].color"
          variant="subtle"
          size="xs"
        >
          {{ APPROVAL_STATUS_META[item.status].label }}
        </UBadge>
        <UBadge
          color="neutral"
          variant="soft"
          size="xs"
        >
          {{ APPROVAL_KIND_META[item.kind] }}
        </UBadge>
        <UBadge
          :color="APPROVAL_RISK_META[item.risk].color"
          variant="subtle"
          size="xs"
        >
          风险 {{ APPROVAL_RISK_META[item.risk].label }}
        </UBadge>
        <NuxtLink
          v-if="novelTitle"
          :to="novelTo"
          class="approval-row__novel"
        >
          {{ novelTitle }}
        </NuxtLink>
      </div>

      <div class="approval-row__meta">
        <span
          v-if="phaseMeta"
          class="approval-row__phase"
          :data-phase="phase"
        >
          {{ phaseMeta.label }}
        </span>
        <span class="approval-row__time">
          提交 {{ item.createdAtLabel }}
          <template v-if="item.status !== 'pending'">
            · 更新 {{ item.updatedAtLabel }}
          </template>
        </span>
      </div>
    </div>

    <p
      v-if="item.description"
      class="approval-row__description"
    >
      {{ item.description }}
    </p>

    <div
      v-if="item.diff.length"
      class="approval-row__diff"
    >
      <div
        v-for="field in item.diff"
        :key="field.label"
        class="approval-row__diff-item"
      >
        <span class="approval-row__diff-label">{{ field.label }}：</span>
        <span class="approval-row__diff-value">{{ field.value }}</span>
      </div>
    </div>

    <div
      v-if="item.evidence || item.review"
      class="approval-row__notes"
    >
      <p
        v-if="item.evidence"
        class="approval-row__note"
      >
        证据 · {{ item.evidence }}
      </p>
      <p
        v-if="item.review"
        class="approval-row__note"
      >
        检查结论 · {{ item.review }}
      </p>
    </div>

    <div class="approval-row__actions">
      <span class="approval-row__source">{{ item.source }}</span>
      <div class="approval-row__controls">
        <template v-if="item.status === 'pending'">
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            icon="i-lucide-x"
            label="驳回"
            :loading="deciding === 'rejected'"
            :disabled="Boolean(deciding)"
            @click="emit('decide', 'rejected')"
          />
          <UButton
            size="sm"
            icon="i-lucide-check"
            label="批准入正典"
            :loading="deciding === 'approved'"
            :disabled="Boolean(deciding)"
            @click="emit('decide', 'approved')"
          />
        </template>
        <template v-else>
          <UButton
            v-if="canRetry"
            color="primary"
            variant="ghost"
            size="sm"
            icon="i-lucide-rotate-ccw"
            label="重试检查"
            :loading="busyAction === 'retry'"
            :disabled="busyAction === 'cancel'"
            @click="emit('retry')"
          />
          <UButton
            v-if="canCancel"
            color="neutral"
            variant="ghost"
            size="sm"
            icon="i-lucide-square"
            label="取消检查"
            :loading="busyAction === 'cancel'"
            :disabled="busyAction === 'retry'"
            @click="emit('cancel')"
          />
        </template>
      </div>
    </div>
  </article>
</template>

<style scoped>
.approval-row {
  padding: 0.9rem 1rem;
}

.approval-row + .approval-row {
  border-top: 1px solid var(--ui-border-muted);
}

.approval-row__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem 1rem;
}

.approval-row__title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
}

.approval-row__title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.approval-row__novel {
  font-size: 0.72rem;
  color: var(--ui-primary);
  text-decoration: none;
}

.approval-row__novel:hover {
  text-decoration: underline;
}

.approval-row__meta {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-shrink: 0;
  font-size: 0.72rem;
  color: var(--ui-text-dimmed);
}

.approval-row__phase {
  color: var(--ui-text-muted);
}

.approval-row__phase[data-phase="processing"] {
  color: var(--ui-info);
}

.approval-row__phase[data-phase="completed"] {
  color: var(--ui-success);
}

.approval-row__time {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.approval-row__description {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--ui-text-muted);
  white-space: pre-wrap;
}

.approval-row__diff {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.65rem;
}

.approval-row__diff-item {
  padding: 0.3rem 0.65rem;
  border-radius: 0.5rem;
  background-color: var(--ui-bg-muted);
  font-size: 0.72rem;
  line-height: 1.6;
}

.approval-row__diff-label {
  color: var(--ui-text-dimmed);
}

.approval-row__diff-value {
  color: var(--ui-text);
}

.approval-row__notes {
  display: grid;
  gap: 0.4rem;
  margin-top: 0.65rem;
}

.approval-row__note {
  margin: 0;
  padding: 0.45rem 0.7rem;
  border-left: 2px solid color-mix(in oklab, var(--ui-primary) 50%, transparent);
  border-radius: 0.4rem;
  background-color: color-mix(in oklab, var(--ui-bg-muted) 75%, transparent);
  font-size: 0.72rem;
  line-height: 1.7;
  color: var(--ui-text-muted);
}

.approval-row__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.approval-row__source {
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.approval-row__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-left: auto;
}
</style>
