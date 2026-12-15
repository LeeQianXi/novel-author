<script setup lang="ts">
import type { Approval } from '~/types/studio'
import { APPROVAL_KIND_META, APPROVAL_RISK_META } from '~/utils/studio'

defineProps<{ item: Approval }>()

const emit = defineEmits<{ decide: [decision: 'approved' | 'rejected'] }>()
</script>

<template>
  <UPageCard
    :title="item.title"
    :description="item.description"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div class="flex flex-wrap items-center gap-2">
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
        <span class="ml-auto text-xs text-dimmed">{{ item.createdAt }}</span>
      </div>
    </template>

    <template #footer>
      <div class="w-full">
        <div class="flex flex-wrap gap-2">
          <div
            v-for="field in item.diff"
            :key="field.label"
            class="rounded-lg bg-elevated/70 px-3 py-1.5 text-xs"
          >
            <span class="text-dimmed">{{ field.label }}：</span>
            <span class="text-default">{{ field.value }}</span>
          </div>
        </div>

        <div class="mt-3 rounded-lg border-l-2 border-primary/50 bg-elevated/40 px-3 py-2 text-xs leading-5 text-muted">
          证据 · {{ item.evidence }}
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-2">
          <span class="text-[11px] text-dimmed">{{ item.source }}</span>

          <template v-if="item.status === 'pending'">
            <UButton
              class="ml-auto"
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
            class="ml-auto"
            :color="item.status === 'approved' ? 'success' : 'error'"
            variant="subtle"
            size="sm"
          >
            {{ item.status === 'approved' ? '已批准' : '已驳回' }}
          </UBadge>
        </div>
      </div>
    </template>
  </UPageCard>
</template>
