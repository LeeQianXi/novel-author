<!-- 测试模型连接。 -->
<script setup lang="ts">
import type { ModelInfo, Provider } from '~/types/studio'
import { PROVIDER_PROTOCOL_META, PROVIDER_STATUS_META } from '~/utils/studio'

/** 模型 Test 结果的数据结构。 */
interface ModelTestResult {
  /** 是否成功。 */
  ok: boolean
  /** 输出。 */
  output?: string
  /** 错误信息。 */
  error?: string
  /** 耗时（毫秒）。 */
  latencyMs?: number
}

const props = defineProps<{
  /** 供应方。 */
  provider: Provider | null
  /** 模型列表。 */
  models: ModelInfo[]
  /** 模型ID。 */
  modelId?: string
}>()

const open = defineModel<boolean>('open', { required: true })
const testing = ref(false)
const hasTested = ref(false)
const selectedModelId = ref('')
const testOutput = ref('准备测试。点击「开始测试」开始…')

const protocolMeta = computed(() => (
  props.provider ? PROVIDER_PROTOCOL_META[props.provider.protocol] : null
))
const statusMeta = computed(() => (
  props.provider ? PROVIDER_STATUS_META[props.provider.status] : null
))
const modelItems = computed(() => props.models.map(model => ({
  label: model.name,
  value: model.id
})))
const selectedModelRawId = computed(() => (
  selectedModelId.value.split(':').slice(1).join(':') || selectedModelId.value
))
const testPrompt = 'hi'

/** resetTest。 */
function resetTest() {
  selectedModelId.value = props.modelId && props.models.some(model => model.id === props.modelId)
    ? props.modelId
    : props.models[0]?.id ?? ''
  hasTested.value = false
  testOutput.value = '准备测试。点击「开始测试」开始…'
}

watch(() => [open.value, props.provider?.id, props.modelId], () => {
  if (open.value && !testing.value) {
    resetTest()
  }
}, { immediate: true })

watch(selectedModelId, () => {
  if (!testing.value) {
    hasTested.value = false
    testOutput.value = '准备测试。点击「开始测试」开始…'
  }
})

/** 执行test。 */
async function runTest() {
  if (!props.provider || !selectedModelId.value || testing.value) {
    return
  }
  testing.value = true
  hasTested.value = false
  testOutput.value = '正在测试，请稍候…'
  try {
    const result = await $fetch<ModelTestResult>('/api/models/test', {
      method: 'POST',
      body: {
        model: selectedModelId.value
      }
    })
    hasTested.value = true
    const latency = result.latencyMs !== undefined ? `${result.latencyMs} ms` : '—'
    if (!result.ok) {
      testOutput.value = [
        `开始测试账号：${props.provider.name}`,
        `账号类型：${props.provider.hasKey ? 'apikey' : 'local'}`,
        `使用模型：${selectedModelRawId.value}`,
        `发送测试消息："${testPrompt}"`,
        `耗时：${latency}`,
        '',
        '请求失败：',
        result.error || '模型测试失败'
      ].join('\n')
      return
    }
    testOutput.value = [
      `开始测试账号：${props.provider.name}`,
      `账号类型：${props.provider.hasKey ? 'apikey' : 'local'}`,
      '已连接到 API',
      `使用模型：${selectedModelRawId.value}`,
      `发送测试消息："${testPrompt}"`,
      '响应：',
      result.output || '模型返回了空文本',
      `耗时：${latency}`,
      '',
      '测试完成！'
    ].join('\n')
  } catch (error) {
    hasTested.value = true
    testOutput.value = [
      `开始测试账号：${props.provider.name}`,
      `账号类型：${props.provider.hasKey ? 'apikey' : 'local'}`,
      `使用模型：${selectedModelRawId.value}`,
      `发送测试消息："${testPrompt}"`,
      '',
      '请求失败：',
      error instanceof Error ? error.message : '请稍后重试'
    ].join('\n')
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="测试账号连接"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <div
        v-if="provider"
        class="model-test-panel"
      >
        <div class="model-test__account">
          <span class="model-test__account-icon">
            <UIcon
              :name="protocolMeta?.icon ?? 'i-lucide-bot'"
              class="size-5"
            />
          </span>
          <div class="model-test__account-info">
            <p class="model-test__account-name">
              {{ provider.name }}
            </p>
            <div class="model-test__account-meta">
              <UBadge
                color="neutral"
                variant="subtle"
                size="xs"
              >
                {{ provider.hasKey ? 'APIKEY' : '本地' }}
              </UBadge>
              <span>账号</span>
              <span>{{ protocolMeta?.label }}</span>
            </div>
          </div>
          <UBadge
            v-if="statusMeta"
            :color="statusMeta.color"
            variant="subtle"
          >
            {{ statusMeta.label }}
          </UBadge>
        </div>

        <UFormField label="选择测试模型">
          <USelect
            v-model="selectedModelId"
            :items="modelItems"
            :disabled="testing"
            class="w-full"
          />
        </UFormField>

        <pre
          class="model-test__output"
          aria-live="polite"
        >{{ testOutput }}</pre>

        <div class="model-test__summary">
          <span>测试模型</span>
          <span>提示词：&quot;{{ testPrompt }}&quot;</span>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="model-test__footer">
        <UButton
          color="neutral"
          variant="ghost"
          label="关闭"
          :disabled="testing"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-play"
          :label="hasTested ? '重试' : '开始测试'"
          :loading="testing"
          :disabled="!provider || !selectedModelId"
          @click="runTest"
        />
      </div>
    </template>
  </UModal>
</template>

<style scoped>
.model-test-panel {
  display: grid;
  gap: 1.25rem;
}

.model-test__account {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--ui-border-muted);
}

.model-test__account-icon {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
  color: var(--ui-text-muted);
}

.model-test__account-info {
  min-width: 0;
  flex: 1;
}

.model-test__account-name {
  margin: 0;
  overflow: hidden;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ui-text-highlighted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-test__account-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.35rem;
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.model-test__output {
  display: block;
  min-height: 12rem;
  max-height: 22rem;
  margin: 0;
  overflow: auto;
  padding: 0.85rem 1rem;
  border: 1px solid var(--ui-border-muted);
  border-radius: 0.75rem;
  background-color: var(--ui-bg-elevated);
  color: var(--ui-text-muted);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.model-test__summary {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.7rem;
  color: var(--ui-text-dimmed);
}

.model-test__footer {
  display: flex;
  width: 100%;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>
