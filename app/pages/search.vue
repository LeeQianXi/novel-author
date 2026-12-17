<!-- 提供小说资料检索界面。 -->
<script setup lang="ts">
import type {
  EmbeddingIndexStatus,
  SemanticSearchResponse,
  SemanticSearchResult
} from '~/types/studio'
import {
  useEmbeddingStatusQuery,
  useNovelsQuery
} from '~/composables/useStudioQueries'

useHead({ title: '语义检索' })

const route = useRoute()
const router = useRouter()
const toast = useToast()

const novelsQuery = useNovelsQuery()
await novelsQuery.refresh()
const { data: novels } = novelsQuery

const selectedProjectId = ref(
  typeof route.query.project === 'string'
  && novels.value.some(project => project.id === route.query.project)
    ? route.query.project
    : novels.value[0]?.id ?? ''
)
const searchQuery = ref(typeof route.query.q === 'string' ? route.query.q : '')
const statusQuery = useEmbeddingStatusQuery(selectedProjectId)
if (selectedProjectId.value) {
  await statusQuery.refresh()
}
const { data: status } = statusQuery

const projectItems = computed(() => novels.value.map(project => ({
  label: project.title,
  value: project.id
})))
const results = ref<SemanticSearchResult[]>([])
const resultsAvailable = ref(true)
const resultsReason = ref<string | null>(null)
const searched = ref(false)
const searching = ref(false)
const rebuilding = ref(false)

/** 执行检索。 */
async function runSearch() {
  const query = searchQuery.value.trim()
  if (!query || !selectedProjectId.value) {
    return
  }
  searching.value = true
  searched.value = true
  try {
    const response = await $fetch<SemanticSearchResponse>(
      `/api/novels/${selectedProjectId.value}/embeddings/search`,
      {
        method: 'POST',
        body: {
          query,
          limit: 10
        }
      }
    )
    resultsAvailable.value = response.available
    resultsReason.value = response.reason
    results.value = response.results
  } catch (error) {
    resultsAvailable.value = false
    resultsReason.value = error instanceof Error ? error.message : '语义检索失败'
    results.value = []
    toast.add({
      title: '语义检索失败',
      description: resultsReason.value,
      color: 'error'
    })
  } finally {
    searching.value = false
  }
}

/** 重建索引。 */
async function rebuildIndex() {
  if (!selectedProjectId.value) {
    return
  }
  rebuilding.value = true
  try {
    const next = await $fetch<EmbeddingIndexStatus>(
      `/api/novels/${selectedProjectId.value}/embeddings/rebuild`,
      { method: 'POST' }
    )
    await statusQuery.refresh()
    toast.add({
      title: '向量索引已重建',
      description: `${next.chapters} 个章节、${next.nodes} 个节点、${next.chunks} 个分块`,
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '重建向量索引失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  } finally {
    rebuilding.value = false
  }
}

watch(selectedProjectId, async (projectId) => {
  results.value = []
  searched.value = false
  resultsAvailable.value = true
  resultsReason.value = null
  if (projectId && route.query.project !== projectId) {
    await router.replace({ query: { ...route.query, project: projectId } })
  }
  if (projectId) {
    await statusQuery.refresh()
  }
})

/** 处理match Percent。
 * @param score - 匹配分数
 */
function matchPercent(score: number) {
  return `${Math.max(0, Math.round(score * 100))}%`
}
</script>

<template>
  <UPage>
    <UContainer>
      <UPageHeader
        title="语义检索"
      >
        <template #links>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-arrow-left"
            label="返回工作台"
            to="/"
          />
        </template>
      </UPageHeader>
    </UContainer>

    <UPageBody>
      <UContainer>
        <section class="space-y-4">
          <div class="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-end">
            <UFormField label="作品">
              <USelect
                v-model="selectedProjectId"
                :items="projectItems"
                class="w-full"
              />
            </UFormField>
            <UFormField label="检索内容">
              <UInput
                v-model="searchQuery"
                icon="i-lucide-search"
                placeholder="输入人物、情节或设定描述"
                class="w-full"
                :disabled="searching"
                @keyup.enter="runSearch"
              />
            </UFormField>
            <UButton
              icon="i-lucide-search"
              label="检索"
              :loading="searching"
              :disabled="!searchQuery.trim() || !selectedProjectId"
              @click="runSearch"
            />
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-y border-default py-3">
            <div
              v-if="status.configured"
              class="space-y-1"
            >
              <p class="text-sm text-default">
                {{ status.modelName }}
                <span class="text-dimmed">· {{ status.providerName }}</span>
                <span class="text-dimmed">· {{ status.dimensions }} 维</span>
              </p>
              <p class="text-xs text-dimmed">
                已索引 {{ status.chapters }} 个章节、{{ status.nodes }} 个节点、{{ status.chunks }} 个分块
                <span v-if="status.lastIndexedAt"> · 最近更新 {{ status.lastIndexedAt }}</span>
                <span v-if="!status.chunks"> · 尚未建立索引</span>
              </p>
            </div>
            <div
              v-else
              class="space-y-1"
            >
              <p class="text-sm text-warning">
                向量化模型不可用
              </p>
              <p class="text-xs text-dimmed">
                {{ status.reason }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <UButton
                v-if="!status.configured"
                color="neutral"
                variant="outline"
                size="sm"
                label="模型与角色"
                to="/models"
              />
              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-refresh-cw"
                label="重建索引"
                :loading="rebuilding"
                :disabled="!status.configured || rebuilding"
                @click="rebuildIndex"
              />
            </div>
          </div>
        </section>

        <section class="mt-6">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              检索结果
            </h2>
            <span
              v-if="searched && resultsAvailable"
              class="text-xs text-dimmed"
            >
              {{ results.length }} 条
            </span>
          </div>

          <div
            v-if="searched && !resultsAvailable"
            class="rounded-lg border border-warning/30 bg-warning/5 p-4"
          >
            <p class="text-sm text-warning">
              检索不可用
            </p>
            <p class="mt-1 text-xs leading-5 text-muted">
              {{ resultsReason }}
            </p>
          </div>

          <UEmpty
            v-else-if="searched && !results.length"
            icon="i-lucide-search-x"
            title="没有匹配的内容"
            description="可以尝试调整检索描述，或先重建该作品的向量索引。"
            variant="naked"
          />

          <div
            v-else-if="searched"
            class="divide-y divide-default border-y border-default"
          >
            <article
              v-for="item in results"
              :key="`${item.sourceType}:${item.sourceId}`"
              class="py-4"
            >
              <div class="flex items-start gap-2">
                <UBadge
                  :color="item.sourceType === 'chapter' ? 'info' : 'neutral'"
                  variant="subtle"
                  size="sm"
                >
                  {{ item.sourceType === 'chapter' ? '章节' : '节点' }}
                </UBadge>
                <div class="min-w-0 flex-1">
                  <NuxtLink
                    :to="item.href"
                    class="text-base font-medium text-highlighted hover:text-primary"
                  >
                    {{ item.title }}
                  </NuxtLink>
                  <p class="mt-2 text-sm leading-6 text-muted">
                    {{ item.snippet }}
                  </p>
                  <p class="mt-2 text-xs text-dimmed">
                    相似度 {{ matchPercent(item.score) }}
                    <span v-if="item.chunkIndex !== undefined"> · 第 {{ item.chunkIndex + 1 }} 个分块</span>
                  </p>
                </div>
              </div>
            </article>
          </div>

          <p
            v-else
            class="text-sm text-muted"
          >
            输入描述，检索相关章节与世界观节点。
          </p>
        </section>
      </UContainer>
    </UPageBody>
  </UPage>
</template>
