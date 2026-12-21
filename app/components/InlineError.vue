<!-- 展示局部加载失败提示。 -->
<script setup lang="ts">
const props = defineProps<{
  /** 错误标题。 */
  title?: string
  /** 错误描述。 */
  message?: string
}>()

const emit = defineEmits<{
  /** 重试加载。 */
  retry: []
}>()
</script>

<template>
  <UAlert
    icon="i-lucide-triangle-alert"
    color="error"
    variant="soft"
    orientation="horizontal"
    :title="props.title ?? '加载失败'"
    :description="props.message"
    :ui="{
      root: 'items-start p-3',
      icon: 'size-4 mt-0.5',
      title: 'text-xs font-medium',
      description: 'mt-0.5 text-xs leading-5 opacity-90',
      actions: 'items-start'
    }"
  >
    <template #actions>
      <UButton
        size="xs"
        color="neutral"
        variant="outline"
        icon="i-lucide-refresh-cw"
        label="重试"
        @click="emit('retry')"
      />
    </template>
  </UAlert>
</template>
