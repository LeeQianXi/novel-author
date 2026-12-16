import type { Provider } from '../../app/types/studio'

export interface ProviderModelSync {
  id: string
  name: string
  contextWindow: string
  maxOutput: string
  caps: string[]
  price: string
}

export interface ProviderProbeResult {
  models: ProviderModelSync[]
  latencyMs: number
}

const REQUEST_TIMEOUT = 15_000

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

function trimBaseUrl(url: string) {
  return url.trim().replace(/\/+$/, '')
}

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

function recordOf(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function arrayOfStrings(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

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

function formatPrice(value: number) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)))
}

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

function looksLikeEmbeddingModel(modelId: string) {
  return /(embed|bge|e5|nomic|mxbai)/i.test(modelId)
}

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
