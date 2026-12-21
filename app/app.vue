<!-- 配置应用入口和全局界面。 -->
<script setup lang="ts">
import { zh_cn } from '@nuxt/ui/locale'

useRealtimeUpdates()

// html 已用 scrollbar-gutter: stable 预留滚动条空间，关闭 Reka 滚动锁的 padding 补偿，避免弹窗打开时内容横向偏移。
const scrollBody = { padding: 0, margin: 0 }

useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' }
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico' }
  ],
  htmlAttrs: {
    lang: 'zh-CN'
  },
  titleTemplate: title => title ? `${title} · 墨案` : '墨案 · AI 小说创作台'
})

useSeoMeta({
  description: '本地、单人的 AI 小说创作工作台：章节链、节点与关系，以及可审批的 AI 团队任务。'
})
</script>

<template>
  <UApp
    :locale="zh_cn"
    :scroll-body="scrollBody"
  >
    <NuxtLoadingIndicator color="var(--ui-primary)" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
