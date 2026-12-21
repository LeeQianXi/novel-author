<!-- 配置整个工作台共用的 Embedding 向量化模型。 -->
<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'
import type { WorkspaceSettings } from '~/types/studio'
import { EMBEDDING_DIMENSIONS } from '~/types/enums'
import {
  useModelsQuery,
  useWorkspaceSettingsQuery
} from '~/composables/useStudioQueries'
import { queryKeys } from '~/utils/queryKeys'

useHead({ title: '工作台设置 · 向量化' })

const toast = useToast()
const queryCache = useQueryCache()

const settingsQuery = useWorkspaceSettingsQuery()
const modelsQuery = useModelsQuery()
await Promise.all([
  settingsQuery.refresh(),
  modelsQuery.refresh()
])
const { data: settings } = settingsQuery
const { data: models } = modelsQuery

const embeddingModels = computed(() => (
  models.value.filter(model => model.caps.includes('Embedding'))
))
const modelItems = computed(() => embeddingModels.value.map(model => ({
  label: `${model.name} · ${model.provider}`,
  value: model.id
})))
const currentValue = computed(() => settings.value.embeddingProviderModel ?? '')
const currentModel = computed(() => (
  embeddingModels.value.find(model => model.id === currentValue.value) ?? null
))
const currentMissing = computed(() => (
  Boolean(currentValue.value) && !currentModel.value
))

const selectedModel = ref('')
watch(currentValue, (value) => {
  selectedModel.value = value
}, { immediate: true })

const selectedModelMeta = computed(() => (
  embeddingModels.value.find(model => model.id === selectedModel.value) ?? null
))
const hasChange = computed(() => selectedModel.value !== currentValue.value)

const confirmOpen = ref(false)
const pendingValue = ref<string | null>(null)
const pendingIsClear = computed(() => pendingValue.value === null)
const pendingModelMeta = computed(() => (
  embeddingModels.value.find(model => model.id === pendingValue.value) ?? null
))

const { mutateAsync: saveEmbeddingMutation, isLoading: saving } = useMutation({
  mutation: (embeddingProviderModel: string | null) => $fetch<WorkspaceSettings>('/api/settings', {
    method: 'PATCH',
    body: { embeddingProviderModel }
  }),
  async onSuccess() {
    await queryCache.invalidateQueries({ key: queryKeys.settings() })
  }
})

/** 提交向量化配置。
 * @param value - 模型全局 ID 或 null
 */
async function applyEmbeddingSetting(value: string | null) {
  try {
    await saveEmbeddingMutation(value)
    confirmOpen.value = false
    pendingValue.value = null
    selectedModel.value = value ?? ''
    toast.add({
      title: value ? '向量化模型已更新' : '向量化配置已清除',
      description: '已有向量索引已清空，可在语义检索页按作品重建索引',
      color: 'success'
    })
  } catch (error) {
    toast.add({
      title: '保存向量化配置失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

/** 请求保存当前选择。 */
function requestSave() {
  if (!selectedModel.value) {
    toast.add({
      title: '请先选择 Embedding 模型',
      color: 'warning'
    })
    return
  }
  if (!hasChange.value) {
    toast.add({
      title: '向量化模型未变化',
      color: 'neutral'
    })
    return
  }
  if (currentValue.value) {
    pendingValue.value = selectedModel.value
    confirmOpen.value = true
    return
  }
  void applyEmbeddingSetting(selectedModel.value)
}

/** 请求清除当前配置。 */
function requestClear() {
  if (!currentValue.value) {
    return
  }
  pendingValue.value = null
  confirmOpen.value = true
}
</script>

<template>
  <div class="page-stack">
    <section>
      <div class="section-head">
        <h2 class="section-title">
          当前配置
        </h2>
      </div>
      <p class="embedding-lead">
        向量化配置属于整个工作台，与作品完全独立；所有作品的章节召回与语义检索共用同一个 Embedding 模型。配置完成后，进入任意作品的「协作 → 语义检索」即可重建索引并检索。
      </p>

      <dl class="detail-grid">
        <div class="detail-item">
          <dt class="detail-term">
            模型
          </dt>
          <dd class="detail-value detail-value--strong">
            <template v-if="currentModel">
              {{ currentModel.name }}
            </template>
            <span
              v-else-if="currentValue"
              class="text-warning"
            >
              当前配置的模型不存在
            </span>
            <span
              v-else
              class="text-dimmed"
            >
              未配置
            </span>
          </dd>
        </div>
        <div class="detail-item">
          <dt class="detail-term">
            Provider
          </dt>
          <dd class="detail-value">
            {{ currentModel?.provider ?? '—' }}
          </dd>
        </div>
        <div class="detail-item">
          <dt class="detail-term">
            模型标识
          </dt>
          <dd class="detail-value">
            <code v-if="currentValue">{{ currentValue }}</code>
            <span
              v-else
              class="text-dimmed"
            >
              —
            </span>
          </dd>
        </div>
        <div class="detail-item">
          <dt class="detail-term">
            向量维度
          </dt>
          <dd class="detail-value">
            {{ EMBEDDING_DIMENSIONS }} 维
          </dd>
        </div>
        <div
          v-if="currentMissing"
          class="detail-item detail-item--wide"
        >
          <dt class="detail-term">
            状态
          </dt>
          <dd class="detail-value text-warning">
            模型池或 Provider 同步无法移除正在使用的模型；若模型目录已变化，请重新选择 Embedding 模型。
          </dd>
        </div>
      </dl>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">
          选择向量化模型
        </h2>
        <span class="section-count">{{ embeddingModels.length }} 个可用模型</span>
      </div>

      <div class="embedding-form">
        <UFormField
          label="Embedding 模型"
          :help="selectedModelMeta ? `${selectedModelMeta.id}` : '仅显示能力包含 Embedding 的模型'"
          class="w-full"
        >
          <USelect
            v-model="selectedModel"
            :items="modelItems"
            placeholder="选择 Embedding 模型"
            class="w-full"
            :disabled="!embeddingModels.length || saving"
          />
        </UFormField>
        <div class="embedding-actions">
          <UButton
            icon="i-lucide-check"
            label="保存配置"
            :loading="saving"
            :disabled="saving || !selectedModel || !hasChange"
            @click="requestSave"
          />
          <UButton
            v-if="currentValue"
            color="error"
            variant="ghost"
            icon="i-lucide-x"
            label="清除配置"
            :disabled="saving"
            @click="requestClear"
          />
        </div>
      </div>

      <div
        v-if="!embeddingModels.length"
        class="embedding-hint"
      >
        <p>
          尚未同步到支持 Embedding 的模型，请先到 Provider 页面添加并同步模型目录。
        </p>
        <UButton
          color="neutral"
          variant="outline"
          size="xs"
          icon="i-lucide-plug"
          label="前往 Provider"
          to="/setting/provider"
        />
      </div>

      <div
        v-if="hasChange && currentValue && selectedModel"
        class="embedding-warning"
      >
        切换向量化模型会清空全部作品已有的章节与节点向量索引，保存后需要按作品重新建立索引。
      </div>
    </section>

    <UModal
      v-model:open="confirmOpen"
      :title="pendingIsClear ? '清除向量化配置' : '切换向量化模型'"
    >
      <template #body>
        <p class="text-sm leading-6 text-default">
          <template v-if="pendingIsClear">
            清除后，工作台将不再配置向量化模型，章节召回与语义检索不可用；全部已有向量索引会被清空。
          </template>
          <template v-else>
            将向量化模型切换为「{{ pendingModelMeta?.name ?? pendingValue }}」会清空全部作品已有的章节与节点向量索引，之后可在语义检索页按作品重建索引。
          </template>
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            :disabled="saving"
            @click="confirmOpen = false"
          />
          <UButton
            :color="pendingIsClear ? 'error' : 'primary'"
            :icon="pendingIsClear ? 'i-lucide-trash-2' : 'i-lucide-check'"
            :label="pendingIsClear ? '清除配置' : '确认切换'"
            :loading="saving"
            @click="applyEmbeddingSetting(pendingValue)"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.embedding-lead {
  margin-bottom: 1rem;
  font-size: 0.85rem;
  line-height: 1.75;
  color: var(--ui-text-muted);
}

.detail-grid {
  display: grid;
  gap: 1rem 1.5rem;
  margin: 0;
}

@media (min-width: 640px) {
  .detail-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.detail-item--wide {
  grid-column: 1 / -1;
}

.detail-term {
  font-size: 0.75rem;
  color: var(--ui-text-dimmed);
}

.detail-value {
  margin: 0.3rem 0 0;
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--ui-text);
  overflow-wrap: anywhere;
}

.detail-value--strong {
  font-weight: 500;
  color: var(--ui-text-highlighted);
}

.embedding-form {
  display: grid;
  gap: 1rem;
  max-width: 34rem;
}

.embedding-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.embedding-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  border: 1px dashed var(--ui-border);
  border-radius: 0.75rem;
  font-size: 0.8rem;
  line-height: 1.6;
  color: var(--ui-text-muted);
}

.embedding-warning {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid color-mix(in oklab, var(--ui-warning) 30%, transparent);
  border-radius: 0.75rem;
  background-color: color-mix(in oklab, var(--ui-warning) 5%, transparent);
  font-size: 0.8rem;
  line-height: 1.6;
  color: var(--ui-warning);
}
</style>
