<script setup lang="ts">
import { useChapterInsightsQuery } from '~/composables/useStudioQueries'
import {
  CHAPTER_ASSERTION_STATE_LABELS,
  CHAPTER_CONTEXT_LEVEL_META,
  CHAPTER_ISSUE_SEVERITY_LABELS
} from '~/utils/studio'

const INSIGHT_TABS = ['context', 'assertions', 'issues'] as const
type InsightTab = typeof INSIGHT_TABS[number]

const insightTabMeta: Record<InsightTab, { label: string, icon: string }> = {
  context: { label: '上下文', icon: 'i-lucide-layers' },
  assertions: { label: '断言', icon: 'i-lucide-list-tree' },
  issues: { label: '校验', icon: 'i-lucide-shield-check' }
}

const activeTab = ref<InsightTab>('context')

const tabs: { label: string, value: InsightTab, icon: string, slot: InsightTab }[] = INSIGHT_TABS.map(value => ({
  label: insightTabMeta[value].label,
  value,
  icon: insightTabMeta[value].icon,
  slot: value
}))

const insightsQuery = useChapterInsightsQuery()
await insightsQuery.refresh()
const { data: insights } = insightsQuery

const contextItems = computed(() => insights.value.contextItems)
const assertions = computed(() => insights.value.assertions)
const issues = computed(() => insights.value.issues)
</script>

<template>
  <UTabs
    v-model="activeTab"
    :items="tabs"
    color="primary"
    variant="link"
    :ui="{ list: 'w-full' }"
  >
    <template #context>
      <div class="space-y-3 pt-2">
        <div
          v-for="item in contextItems"
          :key="item.title"
          class="rounded-lg border border-default bg-elevated/40 p-3"
        >
          <div class="flex items-center gap-2">
            <UBadge
              :color="CHAPTER_CONTEXT_LEVEL_META[item.level].color"
              variant="subtle"
              size="sm"
            >
              {{ CHAPTER_CONTEXT_LEVEL_META[item.level].label }}
            </UBadge>
            <span class="truncate text-sm font-medium text-highlighted">{{ item.title }}</span>
          </div>
          <p class="mt-2 text-sm leading-6 text-muted">
            {{ item.detail }}
          </p>
          <p class="mt-1.5 text-xs text-dimmed">
            选中原因：{{ item.reason }}
          </p>
        </div>
      </div>
    </template>

    <template #assertions>
      <div class="space-y-2 pt-2">
        <div
          v-for="item in assertions"
          :key="item.text"
          class="rounded-lg border border-default p-3"
        >
          <p class="text-sm leading-6 text-default">
            {{ item.text }}
          </p>
          <div class="mt-2 flex items-center justify-between gap-2">
            <UBadge
              :color="item.color"
              variant="subtle"
              size="sm"
            >
              {{ CHAPTER_ASSERTION_STATE_LABELS[item.state] }}
            </UBadge>
            <span class="text-xs text-dimmed">{{ item.evidence }}</span>
          </div>
        </div>
      </div>
    </template>

    <template #issues>
      <div class="space-y-2 pt-2">
        <div
          v-for="item in issues"
          :key="item.title"
          class="rounded-lg border border-default p-3"
        >
          <div class="flex items-center gap-2">
            <UBadge
              :color="item.color"
              variant="subtle"
              size="sm"
            >
              {{ CHAPTER_ISSUE_SEVERITY_LABELS[item.severity] }}
            </UBadge>
            <span class="text-sm font-medium text-highlighted">{{ item.title }}</span>
          </div>
          <p class="mt-2 text-sm leading-6 text-muted">
            {{ item.detail }}
          </p>
          <p class="mt-1.5 text-xs text-dimmed">
            定位：{{ item.ref }}
          </p>
        </div>
      </div>
    </template>
  </UTabs>
</template>
