<!-- 通过侧滑层管理作品分卷。 -->
<script setup lang="ts">
import type { Volume } from '~/types/studio'

defineProps<{
  /** 项目ID。 */
  projectId: string
  /** 分卷列表。 */
  volumes: Volume[]
  /** 章节数量。 */
  chapterCounts: Record<string, number>
}>()

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <USlideover
    v-model:open="open"
    title="管理卷"
    description="调整卷顺序、编辑卷信息或迁移已有章节，删除卷前需先迁移其中的章节。"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <NovelVolumesSection
        :project-id="projectId"
        :volumes="volumes"
        :chapter-counts="chapterCounts"
      />
    </template>
  </USlideover>
</template>
