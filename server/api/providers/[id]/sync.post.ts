import {
  getProvider,
  getProviderCredential,
  replaceProviderModels,
  setProviderConnectionStatus
} from '../../../mock/state'
import { fetchProviderModels, providerNeedsApiKey } from '../../../utils/providerClient'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const provider = getProvider(providerId)
  if (!provider) {
    throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
  }

  const apiKey = getProviderCredential(providerId)
  if (!apiKey && providerNeedsApiKey(provider)) {
    setProviderConnectionStatus(providerId, false)
    return {
      ok: false,
      message: '未配置 API Key'
    }
  }

  try {
    const result = await fetchProviderModels(provider, apiKey)
    const models = replaceProviderModels(providerId, result.models)
    if (!models) {
      throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
    }
    return {
      ok: true,
      latencyMs: result.latencyMs,
      modelCount: models.length
    }
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      throw error
    }
    setProviderConnectionStatus(providerId, false)
    return {
      ok: false,
      message: error instanceof Error ? error.message : '同步模型失败'
    }
  }
})
