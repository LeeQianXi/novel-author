/** 根据模型标识和供应方配置创建语言模型客户端。 */
import type { LanguageModel } from 'ai'
import { createAnthropic } from '@ai-sdk/anthropic'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'

/** 移除trailing Slash。
 * @param value - 值
 */
function stripTrailingSlash(value: string) {
  return value.replace(/\/+$/, '')
}

/** 补充v1 Suffix。
 * @param value - 值
 */
function withV1Suffix(value: string) {
  const baseUrl = stripTrailingSlash(value)
  return baseUrl.endsWith('/v1') ? baseUrl : `${baseUrl}/v1`
}

/** 解析language 模型。
 * @param modelGlobalId - 模型 全局 ID
 */
export async function resolveLanguageModel(modelGlobalId: string): Promise<LanguageModel> {
  const { providerId, modelId } = resolveModelRef(modelGlobalId)
  const [model, provider] = await Promise.all([
    getModel(modelGlobalId),
    getProvider(providerId)
  ])
  if (!model) {
    throw createError({ statusCode: 400, message: '成员配置的模型不存在' })
  }
  if (!provider) {
    throw createError({ statusCode: 400, message: '成员模型对应的 Provider 不存在' })
  }

  const apiKey = await getProviderCredential(provider.id)
  if (provider.protocol === 'anthropic') {
    if (!apiKey) {
      throw createError({ statusCode: 400, message: 'Anthropic 协议的 Provider 未配置 API Key' })
    }
    return createAnthropic({
      name: provider.name,
      apiKey,
      baseURL: withV1Suffix(provider.baseUrl)
    }).messages(modelId)
  }

  if (provider.protocol === 'openai'
    || provider.protocol === 'openrouter'
    || provider.protocol === 'ollama') {
    return createOpenAICompatible({
      name: provider.name,
      baseURL: provider.protocol === 'ollama'
        ? withV1Suffix(provider.baseUrl)
        : stripTrailingSlash(provider.baseUrl),
      apiKey: apiKey ?? undefined
    }).chatModel(modelId)
  }

  throw createError({ statusCode: 400, message: `不支持的 Provider 协议：${provider.protocol}` })
}
