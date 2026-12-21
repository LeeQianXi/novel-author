/** 提交模型供应方的连接测试。 */
export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const provider = await getProvider(providerId)
  if (!provider) {
    throw createError({ statusCode: 404, message: 'Provider 不存在' })
  }

  try {
    const apiKey = await getProviderCredential(providerId)
    if (!apiKey && providerNeedsApiKey(provider)) {
      throw createError({ statusCode: 400, message: '未配置 API Key' })
    }
    const result = await fetchProviderModels(provider, apiKey)
    await setProviderConnectionStatus(providerId, true)
    wakeModelPool()
    return {
      latencyMs: result.latencyMs,
      modelCount: result.models.length
    }
  } catch (error) {
    await setProviderConnectionStatus(providerId, false)
    if (isError(error)) {
      throw error
    }
    throw createError({
      statusCode: 502,
      message: error instanceof Error && error.message ? error.message : '连接测试失败',
      cause: error
    })
  }
})
