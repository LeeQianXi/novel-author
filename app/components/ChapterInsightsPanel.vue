<script setup lang="ts">
import type { ChapterContextLevel, SemanticColor } from '~/types/studio'
import { useChapterInsightsQuery } from '~/composables/useStudioQueries'

const activeTab = ref('context')

const tabs = [
  { label: '上下文', value: 'context', icon: 'i-lucide-layers', slot: 'context' },
  { label: '断言', value: 'assertions', icon: 'i-lucide-list-tree', slot: 'assertions' },
  { label: '校验', value: 'issues', icon: 'i-lucide-shield-check', slot: 'issues' }
]

const insightsQuery = useChapterInsightsQuery()
await insightsQuery.refresh()
const { data: insights } = insightsQuery

const contextItems = computed(() => insights.value.contextItems)
const assertions = computed(() => insights.value.assertions)
const issues = computed(() => insights.value.issues)

const levelColor: Record<ChapterContextLevel, SemanticColor> = {
  L0: 'primary',
  L1: 'info',
  L2: 'info',
  L3: 'neutral',
  L4: 'warning',
  摘要: 'neutral'
}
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
              :color="levelColor[item.level]"
              variant="subtle"
              size="sm"
            >
              {{ item.level }}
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
              {{ item.state }}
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
              {{ item.severity }}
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
