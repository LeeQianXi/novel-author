<!-- 展示章节状态。 -->
<script setup lang="ts">
const props = defineProps<{ status: ChapterStatus }>()

const meta = computed(() => CHAPTER_STATUS_META[props.status])
</script>

<template>
  <UBadge
    :color="meta.color"
    variant="subtle"
    size="sm"
  >
    {{ meta.label }}
  </UBadge>
</template>
