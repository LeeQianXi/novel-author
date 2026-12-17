/** 提交模型供应方的连接测试。 */
import { getProvider, getProviderCredential, setProviderConnectionStatus } from '../../../utils/modelCatalog'
import { fetchProviderModels, providerNeedsApiKey } from '../../../utils/providerClient'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const provider = await getProvider(providerId)
  if (!provider) {
    throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
  }

  try {
    const apiKey = await getProviderCredential(providerId)
    if (!apiKey && providerNeedsApiKey(provider)) {
      await setProviderConnectionStatus(providerId, false)
      return {
        ok: false,
        message: '未配置 API Key'
      }
    }
    const result = await fetchProviderModels(provider, apiKey)
    await setProviderConnectionStatus(providerId, true)
    return {
      ok: true,
      latencyMs: result.latencyMs,
      modelCount: result.models.length
    }
  } catch (error) {
    await setProviderConnectionStatus(providerId, false)
    return {
      ok: false,
      message: error instanceof Error ? error.message : '连接测试失败'
    }
  }
})
