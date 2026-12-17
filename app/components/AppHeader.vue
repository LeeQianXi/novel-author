<!-- 应用顶部导航。 -->
<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const items: NavigationMenuItem[] = [
  { label: '工作台', to: '/' },
  { label: '语义检索', to: '/search' },
  { label: '模型与角色', to: '/models' }
]
</script>

<template>
  <UHeader
    title="墨案"
    mode="slideover"
  >
    <template #left>
      <AppBrand />
    </template>

    <UNavigationMenu :items="items" />

    <template #right>
      <UColorModeButton
        color="neutral"
        variant="ghost"
      />
    </template>

    <template #body>
      <UNavigationMenu
        :items="items"
        orientation="vertical"
        class="-mx-2.5"
      />
    </template>
  </UHeader>
</template>
