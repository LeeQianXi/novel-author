/** 提交模型供应方的同步。 */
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
    const models = await replaceProviderModels(providerId, result.models)
    if (!models) {
      throw createError({ statusCode: 404, message: 'Provider 不存在' })
    }
    wakeModelPool()
    return {
      latencyMs: result.latencyMs,
      modelCount: models.length
    }
  } catch (error) {
    if (isError(error)) {
      throw error
    }
    await setProviderConnectionStatus(providerId, false)
    throw createError({
      statusCode: 502,
      message: error instanceof Error && error.message ? error.message : '同步模型失败',
      cause: error
    })
  }
})
