<!-- 展示章节状态。 -->
<script setup lang="ts">
import type { ChapterStatus } from '~/types/studio'
import { CHAPTER_STATUS_META } from '~/utils/studio'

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
