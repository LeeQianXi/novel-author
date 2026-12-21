<!-- 编辑模型供应方配置。 -->
<script setup lang="ts">
import { z } from 'zod'
import type { Provider, ProviderProtocol } from '~/types/studio'
import { PROVIDER_PROTOCOLS } from '~/types/enums'
import { queryKeys } from '~/utils/queryKeys'
import { PROVIDER_PROTOCOL_META } from '~/utils/studio'

const props = defineProps<{
  /** 供应方。 */
  provider?: Provider | null
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  /** 是否已保存。 */
  saved: [provider: Provider]
  /** 移除操作。 */
  remove: [provider: Provider]
}>()

const toast = useToast()
const queryCache = useQueryCache()

const protocolDefaults: Record<ProviderProtocol, string> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  ollama: 'http://127.0.0.1:11434',
  openrouter: 'https://openrouter.ai/api/v1'
}

const protocolOptions = PROVIDER_PROTOCOLS.map(value => ({
  label: PROVIDER_PROTOCOL_META[value].label,
  value
}))

/** 供应方 Form State的数据结构。 */
interface ProviderFormState {
  /** 名称。 */
  name: string
  /** 协议。 */
  protocol: ProviderProtocol
  /** baseURL。 */
  baseUrl: string
  /** API键。 */
  apiKey: string
  /** clearAPI键。 */
  clearApiKey: boolean
}

const providerForm = reactive<ProviderFormState>({
  name: '',
  protocol: 'openai',
  baseUrl: protocolDefaults.openai,
  apiKey: '',
  clearApiKey: false
})

const providerSchema = z.object({
  name: z.string().trim().min(1, '请填写 Provider 名称'),
  protocol: z.enum(PROVIDER_PROTOCOLS),
  baseUrl: z.string()
    .trim()
    .min(1, '请填写 Base URL')
    .refine(value => /^https?:\/\//.test(value), 'Base URL 必须以 http:// 或 https:// 开头'),
  apiKey: z.string(),
  clearApiKey: z.boolean()
})

/** resetForm。 */
function resetForm() {
  providerForm.name = ''
  providerForm.protocol = 'openai'
  providerForm.baseUrl = protocolDefaults.openai
  providerForm.apiKey = ''
  providerForm.clearApiKey = false
}

/** 加载form。
 * @param provider - 供应方
 */
function loadForm(provider: Provider) {
  providerForm.name = provider.name
  providerForm.protocol = provider.protocol
  providerForm.baseUrl = provider.baseUrl
  providerForm.apiKey = ''
  providerForm.clearApiKey = false
}

watch([open, () => props.provider?.id], ([isOpen]) => {
  if (!isOpen) {
    return
  }
  if (props.provider) {
    loadForm(props.provider)
  } else {
    resetForm()
  }
}, { immediate: true })

/** 处理on 协议 Change。
 * @param value - 值
 */
function onProtocolChange(value: unknown) {
  const protocol = value as ProviderProtocol
  providerForm.protocol = protocol
  if (!props.provider) {
    providerForm.baseUrl = protocolDefaults[protocol]
  }
}

const apiKeyPlaceholder = computed(() => {
  if (props.provider?.hasKey) {
    return `已保存 ${props.provider.keyHint}，留空保持不变`
  }
  return props.provider?.protocol === 'ollama' ? 'Ollama 通常无需密钥' : '输入 API Key'
})

const { mutateAsync: saveProviderMutation, isLoading: saving } = useMutation({
  mutation: (payload: {
    /** 名称。 */
    name: string
    /** 协议。 */
    protocol: ProviderProtocol
    /** baseURL。 */
    baseUrl: string
    /** API键。 */
    apiKey?: string
    /** clearAPI键。 */
    clearApiKey?: boolean
  }) => props.provider
    ? $fetch<Provider>(`/api/providers/${props.provider.id}`, { method: 'PATCH', body: payload })
    : $fetch<Provider>('/api/providers', { method: 'POST', body: payload }),
  /** on是否成功。 */
  async onSuccess() {
    await Promise.all([
      queryCache.invalidateQueries({ key: queryKeys.providers() }),
      queryCache.invalidateQueries({ key: queryKeys.models() }),
      queryCache.invalidateQueries({ key: queryKeys.modelPool() })
    ])
  }
})

/** 保存供应方。 */
async function saveProvider() {
  const apiKey = providerForm.apiKey.trim()
  const payload = {
    name: providerForm.name.trim(),
    protocol: providerForm.protocol,
    baseUrl: providerForm.baseUrl.trim(),
    ...(apiKey ? { apiKey } : {}),
    ...(props.provider && providerForm.clearApiKey ? { clearApiKey: true } : {})
  }

  try {
    const saved = await saveProviderMutation(payload)
    toast.add({
      title: props.provider ? `已更新 Provider「${saved.name}」` : `已添加 Provider「${saved.name}」`,
      color: 'success'
    })
    emit('saved', saved)
    open.value = false
  } catch (error) {
    toast.add({
      title: '保存 Provider 失败',
      description: error instanceof Error ? error.message : '请稍后重试',
      color: 'error'
    })
  }
}

/** 移除供应方。 */
function removeProvider() {
  if (props.provider) {
    emit('remove', props.provider)
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="provider ? '编辑 Provider' : '添加 Provider'"
    :ui="{ content: 'sm:max-w-xl' }"
  >
    <template #body>
      <UForm
        id="provider-form"
        :schema="providerSchema"
        :state="providerForm"
        class="space-y-4"
        @submit="saveProvider"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField
            label="名称"
            name="name"
            required
          >
            <UInput
              v-model="providerForm.name"
              placeholder="例如：OpenAI"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="协议"
            name="protocol"
            required
          >
            <USelect
              :model-value="providerForm.protocol"
              :items="protocolOptions"
              class="w-full"
              @update:model-value="onProtocolChange"
            />
          </UFormField>
        </div>

        <UFormField
          label="Base URL"
          name="baseUrl"
          required
        >
          <UInput
            v-model="providerForm.baseUrl"
            placeholder="https://api.openai.com/v1"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="API Key"
          name="apiKey"
          :help="provider?.hasKey ? `当前保存的是 ${provider.keyHint}，修改后覆盖旧密钥。` : '密钥只保存在服务端，不会通过接口返回明文。'"
        >
          <UInput
            v-model="providerForm.apiKey"
            type="password"
            autocomplete="new-password"
            :placeholder="apiKeyPlaceholder"
            :disabled="providerForm.clearApiKey"
            class="w-full"
          />
        </UFormField>

        <UCheckbox
          v-if="provider?.hasKey"
          v-model="providerForm.clearApiKey"
          label="清除已保存的密钥"
        />
      </UForm>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UButton
          v-if="provider"
          color="error"
          variant="ghost"
          icon="i-lucide-trash-2"
          label="移除 Provider"
          @click="removeProvider"
        />
        <div class="ml-auto flex items-center gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="open = false"
          />
          <UButton
            type="submit"
            form="provider-form"
            icon="i-lucide-check"
            :label="provider ? '保存' : '创建 Provider'"
            :loading="saving"
            :disabled="saving"
          />
        </div>
      </div>
    </template>
  </USlideover>
</template>
