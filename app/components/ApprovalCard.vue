<!-- 展示审批内容并接收审批决定。 -->
<script setup lang="ts">
import type { Approval, ApprovalDecision } from '~/types/studio'
import { APPROVAL_KIND_META, APPROVAL_RISK_META, APPROVAL_STATUS_META } from '~/utils/studio'

defineProps<{ item: Approval }>()

const emit = defineEmits<{ decide: [decision: ApprovalDecision] }>()
</script>

<template>
  <UPageCard
    :title="item.title"
    :description="item.description"
    :ui="{ header: 'card-header' }"
  >
    <template #header>
      <div class="approval-card__head">
        <UBadge
          color="neutral"
          variant="subtle"
          size="sm"
        >
          {{ APPROVAL_KIND_META[item.kind] }}
        </UBadge>
        <UBadge
          :color="APPROVAL_RISK_META[item.risk].color"
          variant="subtle"
          size="sm"
        >
          风险 {{ APPROVAL_RISK_META[item.risk].label }}
        </UBadge>
        <span class="approval-card__time">{{ item.createdAt }}</span>
      </div>
    </template>

    <template #footer>
      <div class="approval-card__footer">
        <div class="approval-card__diff">
          <div
            v-for="field in item.diff"
            :key="field.label"
            class="approval-card__diff-item"
          >
            <span class="approval-card__diff-label">{{ field.label }}：</span>
            <span class="approval-card__diff-value">{{ field.value }}</span>
          </div>
        </div>

        <div class="approval-card__evidence">
          证据 · {{ item.evidence }}
        </div>

        <div
          v-if="item.review"
          class="approval-card__evidence"
        >
          检查结论 · {{ item.review }}
        </div>

        <div class="approval-card__actions">
          <span class="approval-card__source">{{ item.source }}</span>

          <template v-if="item.status === 'pending'">
            <UButton
              class="approval-card__reject"
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-x"
              label="驳回"
              @click="emit('decide', 'rejected')"
            />
            <UButton
              size="sm"
              icon="i-lucide-check"
              label="批准入正典"
              @click="emit('decide', 'approved')"
            />
          </template>
          <UBadge
            v-else
            class="approval-card__result"
            :color="APPROVAL_STATUS_META[item.status].color"
            variant="subtle"
            size="sm"
          >
            {{ APPROVAL_STATUS_META[item.status].label }}
          </UBadge>
        </div>
      </div>
    </template>
  </UPageCard>
</template>

<style scoped>
.approval-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.approval-card__time {
  margin-left: auto;
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.approval-card__footer {
  width: 100%;
}

.approval-card__diff {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.approval-card__diff-item {
  padding: 0.35rem 0.75rem;
  border-radius: 0.5rem;
  background-color: var(--ui-bg-muted);
  font-size: 0.75rem;
  line-height: 1.6;
}

.approval-card__diff-label {
  color: var(--ui-text-dimmed);
}

.approval-card__diff-value {
  color: var(--ui-text);
}

.approval-card__evidence {
  margin-top: 0.75rem;
  padding: 0.5rem 0.75rem;
  border-left: 2px solid color-mix(in oklab, var(--ui-primary) 50%, transparent);
  border-radius: 0.4rem;
  background-color: color-mix(in oklab, var(--ui-bg-muted) 75%, transparent);
  font-size: 0.75rem;
  line-height: 1.7;
  color: var(--ui-text-muted);
}

.approval-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
}

.approval-card__source {
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.approval-card__reject,
.approval-card__result {
  margin-left: auto;
}
</style>
