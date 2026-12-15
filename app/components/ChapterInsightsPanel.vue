<script setup lang="ts">
import type { SemanticColor } from '~/types/studio'

const activeTab = ref('context')

const tabs = [
  { label: '上下文', value: 'context', icon: 'i-lucide-layers', slot: 'context' },
  { label: '断言', value: 'assertions', icon: 'i-lucide-list-tree', slot: 'assertions' },
  { label: '校验', value: 'issues', icon: 'i-lucide-shield-check', slot: 'issues' }
]

const contextItems = [
  {
    level: 'L0',
    title: '世界规则 · 潮汐律',
    detail: '雾夜潮位超过七尺时旧航线显形；灯灭者不得返港。',
    reason: '硬约束，始终注入'
  },
  {
    level: 'L1',
    title: '卷目标 · 第一卷 雾上来客',
    detail: '让沈知微确认兄长失踪并非意外。',
    reason: '当前卷级目标'
  },
  {
    level: 'L2',
    title: '章目标 · 第三章 北栈桥的来信',
    detail: '一封字迹与兄长相同的信，把沈知微引向旧码头。',
    reason: '本章 patch 草案'
  },
  {
    level: 'L2',
    title: '剧情线 frontier · 主线',
    detail: '下一步：确认来信与灯塔密约的关系。',
    reason: '活跃主线，存在未满足义务'
  },
  {
    level: 'L3',
    title: '场景 · 灯下卷宗',
    detail: '陆照与沈知微在灯下翻检卷宗。',
    reason: '与当前场景直接相关'
  },
  {
    level: 'L4',
    title: '断言 · 名册缺页',
    detail: '十年前北栈桥失踪者名册中，三年前那一页被整齐裁去。',
    reason: '高维检索命中，按意图投影召回'
  },
  {
    level: '摘要',
    title: '最近章节摘要 · 第二章',
    detail: '陆照带来旧卷宗，渡灯名册缺页，守塔人的签名浮出水面。',
    reason: '衔接上一正典修订'
  }
] as const

const levelColor: Record<string, SemanticColor> = {
  L0: 'primary',
  L1: 'info',
  L2: 'info',
  L3: 'neutral',
  L4: 'warning',
  摘要: 'neutral'
}

const assertions = [
  { text: '沈知微收到一封字迹与沈听澜相同的信', state: '强制断言', color: 'primary' as SemanticColor, evidence: '第三章 · 第 1 段' },
  { text: '信背面出现灯塔密约的三道横线记号', state: '强制断言', color: 'primary' as SemanticColor, evidence: '第三章 · 第 3 段' },
  { text: '陆照不在住处，茶还是温的', state: '可选细节', color: 'neutral' as SemanticColor, evidence: '第三章 · 第 4 段' },
  { text: '沈知微决定独自前往旧码头', state: '提议 · 待确认', color: 'warning' as SemanticColor, evidence: '渲染时新增' }
]

const issues = [
  {
    severity: '警告',
    color: 'warning' as SemanticColor,
    title: '知情边界需要复核',
    detail: '顾青崖在第三章尚未正式出场，读者不应提前获得其身份信息。',
    ref: '第三章 · 第 3 段'
  },
  {
    severity: '建议',
    color: 'info' as SemanticColor,
    title: '锚点可精简',
    detail: '当前上下文包含 L3 场景「灯下卷宗」，与本章主场景「北栈桥」关联较弱。',
    ref: '上下文清单'
  },
  {
    severity: '通过',
    color: 'success' as SemanticColor,
    title: '必选锚点全部满足',
    detail: '2 个必选锚点与 1 条未满足义务均已覆盖。',
    ref: '校验器'
  }
]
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
