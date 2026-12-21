<!-- 展示 Nuxt 路由级错误页面。 -->
<script setup lang="ts">
import type { NuxtError } from '#app'
import { zh_cn } from '#ui/locale'

const props = defineProps<{
  /** Nuxt 注入的错误对象。 */
  error: NuxtError
}>()

const displayError = computed(() => {
  const statusCode = props.error.status ?? props.error.statusCode ?? 500
  if (statusCode !== 500) {
    return props.error
  }
  return {
    statusCode,
    statusMessage: '服务器内部错误',
    message: '请求未能完成，请稍后重试'
  }
})
</script>

<template>
  <UApp
    :locale="zh_cn"
  >
    <NuxtLoadingIndicator color="var(--ui-primary)" />
    <NuxtLayout>
      <UError :error="displayError" />
    </NuxtLayout>
  </UApp>
</template>
