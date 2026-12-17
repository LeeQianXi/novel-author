/** 适配不同供应方的模型发现和连接探测。 */
import type { Provider } from '../../app/types/studio'

/** 供应方 模型 Sync的数据结构。 */
export interface ProviderModelSync {
  /** ID。 */
  id: string
  /** 名称。 */
  name: string
  /** 上下文Window。 */
  contextWindow: string
  /** max输出。 */
  maxOutput: string
  /** 模型能力。 */
  caps: string[]
  /** 价格。 */
  price: string
}

/** 供应方 Probe 结果的数据结构。 */
export interface ProviderProbeResult {
  /** 模型列表。 */
  models: ProviderModelSync[]
  /** 耗时（毫秒）。 */
  latencyMs: number
}

const REQUEST_TIMEOUT = 15_000

/** 处理供应方 Needs API 键。
 * @param provider - 供应方
 */
export function providerNeedsApiKey(provider: Pick<Provider, 'protocol' | 'baseUrl'>) {
  if (provider.protocol === 'ollama') {
    return false
  }
  if (provider.protocol === 'openai') {
    try {
      const hostname = new URL(provider.baseUrl).hostname
      return !['localhost', '127.0.0.1', '::1'].includes(hostname)
    } catch {
      return true
    }
  }
  return true
}

/** 去除首尾空白基础 地址。
 * @param url - 地址
 */
function trimBaseUrl(url: string) {
  return url.trim().replace(/\/+$/, '')
}

/** 处理模型 Endpoint。
 * @param provider - 供应方
 */
function modelEndpoint(provider: Provider) {
  const baseUrl = trimBaseUrl(provider.baseUrl)
  switch (provider.protocol) {
    case 'anthropic':
      return baseUrl.endsWith('/v1') ? `${baseUrl}/models` : `${baseUrl}/v1/models`
    case 'ollama':
      return `${baseUrl}/api/tags`
    default:
      return `${baseUrl}/models`
  }
}

/** 处理request Headers。
 * @param provider - 供应方
 * @param apiKey - API 键
 */
function requestHeaders(provider: Provider, apiKey: string | null) {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (provider.protocol === 'anthropic') {
    if (apiKey) {
      headers['x-api-key'] = apiKey
    }
    headers['anthropic-version'] = '2023-06-01'
  } else if (provider.protocol !== 'ollama' && apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }
  return headers
}

/** 记录of。
 * @param value - 值
 */
function recordOf(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

/** 处理string 值。
 * @param value - 值
 */
function stringValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

/** 处理array Of Strings。
 * @param value - 值
 */
function arrayOfStrings(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** 格式化数量上限。
 * @param value - 值
 */
function formatLimit(value: unknown) {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number <= 0) {
    return '—'
  }
  if (number >= 1_000_000) {
    return `${Number((number / 1_000_000).toFixed(1))}M`
  }
  if (number >= 1_000) {
    return `${Math.round(number / 1_000)}k`
  }
  return String(number)
}

/** 格式化price。
 * @param value - 值
 */
function formatPrice(value: number) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)))
}

/** 格式化pricing。
 * @param value - 值
 */
function formatPricing(value: unknown) {
  const pricing = recordOf(value)
  if (!pricing) {
    return '—'
  }
  const prompt = Number(pricing.prompt)
  const completion = Number(pricing.completion)
  if (!Number.isFinite(prompt) || !Number.isFinite(completion)) {
    return '—'
  }
  return `$${formatPrice(prompt * 1_000_000)} / $${formatPrice(completion * 1_000_000)} 每百万 token`
}

/** 处理capability Supported。
 * @param value - 值
 */
function capabilitySupported(value: unknown) {
  if (typeof value === 'boolean') {
    return value
  }
  const capability = recordOf(value)
  if (!capability) {
    return false
  }
  return capability.supported === true
}

/** 处理looks Like 向量 模型。
 * @param modelId - 模型 ID
 */
function looksLikeEmbeddingModel(modelId: string) {
  return /(embed|bge|e5|nomic|mxbai)/i.test(modelId)
}

/** 推断caps。
 * @param record - record
 * @param provider - 供应方
 */
function inferCaps(record: Record<string, unknown>, provider: Provider) {
  const caps = new Set<string>()
  const supportedParameters = new Set(arrayOfStrings(record.supported_parameters))
  const architecture = recordOf(record.architecture)
  const capabilities = recordOf(record.capabilities)
  const inputModalities = new Set([
    ...arrayOfStrings(record.input_modalities),
    ...arrayOfStrings(architecture?.input_modalities)
  ])
  const modelId = stringValue(record.id).toLowerCase()

  if (supportedParameters.has('tools') || capabilitySupported(capabilities?.tool_use)) {
    caps.add('工具')
  }
  if (supportedParameters.has('response_format')
    || supportedParameters.has('structured_outputs')
    || capabilitySupported(capabilities?.structured_outputs)) {
    caps.add('结构化输出')
  }
  if (inputModalities.has('image') || capabilitySupported(capabilities?.image_input)) {
    caps.add('视觉')
  }
  if (looksLikeEmbeddingModel(modelId)) {
    caps.add('Embedding')
  } else if (provider.protocol === 'anthropic') {
    caps.add('流式')
    caps.add('工具')
  } else if (provider.protocol === 'openai' || provider.protocol === 'openrouter') {
    caps.add('流式')
  }
  return [...caps]
}

/** 规范化open Ai 模型。
 * @param record - record
 * @param provider - 供应方
 */
function normalizeOpenAiModel(record: Record<string, unknown>, provider: Provider): ProviderModelSync | null {
  const id = stringValue(record.id)
  if (!id) {
    return null
  }
  const topProvider = recordOf(record.top_provider)
  return {
    id,
    name: stringValue(record.name) || stringValue(record.display_name) || id,
    contextWindow: formatLimit(
      record.context_length ?? record.context_window ?? topProvider?.context_length
    ),
    maxOutput: formatLimit(
      record.max_output_tokens
      ?? record.max_completion_tokens
      ?? topProvider?.max_completion_tokens
    ),
    caps: inferCaps(record, provider),
    price: formatPricing(record.pricing)
  }
}

/** 规范化anthropic 模型。
 * @param record - record
 */
function normalizeAnthropicModel(record: Record<string, unknown>): ProviderModelSync | null {
  const id = stringValue(record.id)
  if (!id) {
    return null
  }
  const capabilities = recordOf(record.capabilities)
  const caps = ['流式', '工具']
  if (capabilitySupported(capabilities?.structured_outputs)) {
    caps.push('结构化输出')
  }
  if (capabilitySupported(capabilities?.image_input)) {
    caps.push('视觉')
  }
  return {
    id,
    name: stringValue(record.display_name) || stringValue(record.name) || id,
    contextWindow: formatLimit(record.max_input_tokens ?? record.context_window ?? record.context_length),
    maxOutput: formatLimit(record.max_tokens ?? record.max_output_tokens),
    caps,
    price: '—'
  }
}

/** 规范化ollama 模型。
 * @param record - record
 */
function normalizeOllamaModel(record: Record<string, unknown>): ProviderModelSync | null {
  const id = stringValue(record.model) || stringValue(record.name)
  if (!id) {
    return null
  }
  const capabilities = arrayOfStrings(record.capabilities)
  const caps = new Set<string>()
  if (capabilities.includes('tools')) {
    caps.add('工具')
  }
  if (capabilities.includes('vision')) {
    caps.add('视觉')
  }
  if (capabilities.includes('embedding') || looksLikeEmbeddingModel(id)) {
    caps.add('Embedding')
  }
  return {
    id,
    name: stringValue(record.name) || id,
    contextWindow: '—',
    maxOutput: '—',
    caps: [...caps],
    price: '—'
  }
}

/** 处理response 错误信息 消息。
 * @param text - 文本
 * @param status - 状态
 */
function responseErrorMessage(text: string, status: number) {
  try {
    const payload = JSON.parse(text) as Record<string, unknown>
    const error = recordOf(payload.error)
    return stringValue(error?.message)
      || stringValue(payload.message)
      || stringValue(payload.error)
      || `HTTP ${status}`
  } catch {
    return text.trim().slice(0, 300) || `HTTP ${status}`
  }
}

/** 请求供应方 模型列表。
 * @param provider - 供应方
 * @param apiKey - API 键
 */
export async function fetchProviderModels(
  provider: Provider,
  apiKey: string | null
): Promise<ProviderProbeResult> {
  const startedAt = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT)

  try {
    const response = await fetch(modelEndpoint(provider), {
      headers: requestHeaders(provider, apiKey),
      signal: controller.signal
    })
    const text = await response.text()
    if (!response.ok) {
      throw new Error(responseErrorMessage(text, response.status))
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(text) as Record<string, unknown>
    } catch {
      throw new Error('Provider 返回的不是合法 JSON')
    }
    const rawModels = provider.protocol === 'ollama' ? payload.models : payload.data
    if (!Array.isArray(rawModels)) {
      throw new Error('Provider 返回的模型列表格式无法识别')
    }

    const models = rawModels.flatMap((item) => {
      const record = recordOf(item)
      if (!record) {
        return []
      }
      const normalized = provider.protocol === 'anthropic'
        ? normalizeAnthropicModel(record)
        : provider.protocol === 'ollama'
          ? normalizeOllamaModel(record)
          : normalizeOpenAiModel(record, provider)
      return normalized ? [normalized] : []
    })
    return {
      models,
      latencyMs: Date.now() - startedAt
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('连接超时', { cause: error })
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}
