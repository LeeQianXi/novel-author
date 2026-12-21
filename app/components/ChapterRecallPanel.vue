<!-- 展示章节召回的参考资料。 -->
<script setup lang="ts">
import type { SemanticSearchResponseVo } from '~/types/vo'

const props = defineProps<{
  /** 章节ID。 */
  chapterId: string
  /** 项目ID。 */
  novelId: string
}>()

const loading = ref(false)
const result = ref<SemanticSearchResponseVo | null>(null)
const errorMessage = ref('')

/** 加载recall。 */
async function loadRecall() {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await $fetch<SemanticSearchResponseDto | null>(`/api/chapters/${props.chapterId}/recall`, {
      method: 'POST'
    })
    result.value = response ? toSemanticSearchResponseVo(response) : null
  } catch (error) {
    result.value = null
    errorMessage.value = error instanceof Error ? error.message : '上下文召回失败'
  } finally {
    loading.value = false
  }
}

onMounted(loadRecall)
watch(() => props.chapterId, loadRecall)
</script>

<template>
  <div class="space-y-3 pt-2">
    <div class="flex items-start justify-between gap-3">
      <p class="text-xs leading-5 text-dimmed">
        以本章标题、摘要和正文检索此前章节与世界观节点。
      </p>
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        icon="i-lucide-refresh-cw"
        label="重新召回"
        :loading="loading"
        @click="loadRecall"
      />
    </div>

    <p
      v-if="errorMessage"
      class="rounded-lg border border-error/30 bg-error/5 p-3 text-xs leading-5 text-error"
    >
      {{ errorMessage }}
    </p>

    <p
      v-else-if="loading && !result"
      class="text-xs text-dimmed"
    >
      正在生成查询向量并召回相关上下文…
    </p>

    <template v-else-if="result">
      <div
        v-if="!result.available"
        class="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-3"
      >
        <p class="text-xs leading-5 text-warning">
          向量化模型不可用：{{ result.reason }}
        </p>
        <UButton
          size="xs"
          color="neutral"
          variant="outline"
          label="前往向量化配置"
          to="/setting/embedding"
        />
      </div>

      <UEmpty
        v-else-if="!result.results.length"
        icon="i-lucide-search-x"
        title="暂无召回结果"
        description="先确认章节和节点已经建立向量索引，再重新召回。"
        variant="naked"
        size="sm"
      >
        <template #actions>
          <UButton
            size="xs"
            color="neutral"
            variant="outline"
            label="打开语义检索"
            :to="`/novels/${novelId}/search`"
          />
        </template>
      </UEmpty>

      <ul
        v-else
        class="divide-y divide-default border-y border-default"
      >
        <li
          v-for="item in result.results"
          :key="`${item.sourceType}:${item.sourceId}`"
          class="py-3"
        >
          <div class="flex items-start gap-2">
            <UBadge
              :color="item.sourceType === 'chapter' ? 'info' : 'neutral'"
              variant="subtle"
              size="xs"
            >
              {{ item.sourceType === 'chapter' ? '前文' : '节点' }}
            </UBadge>
            <div class="min-w-0 flex-1">
              <NuxtLink
                :to="item.href"
                class="block text-sm font-medium text-highlighted hover:text-primary"
              >
                {{ item.title }}
              </NuxtLink>
              <p class="mt-1 text-xs leading-5 text-muted">
                {{ item.snippet }}
              </p>
              <p class="mt-1 text-[11px] text-dimmed">
                相似度 {{ Math.max(0, Math.round(item.score * 100)) }}%
              </p>
            </div>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>
