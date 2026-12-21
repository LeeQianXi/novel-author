/** 更新模型供应方。 */
export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const body = await readValidatedBody(event, data => providerUpdateSchema.parse(data ?? {}))
  const previous = await getProvider(providerId)
  if (!previous) {
    throw createError({ statusCode: 404, message: 'Provider 不存在' })
  }
  const provider = await updateProvider(providerId, body)
  if (!provider) {
    throw createError({ statusCode: 404, message: 'Provider 不存在' })
  }
  if (previous.protocol !== provider.protocol || previous.baseUrl !== provider.baseUrl) {
    const settings = await getWorkspaceSettings()
    if (settings.embeddingProviderModel?.startsWith(`${providerId}:`)) {
      await clearAllEmbeddings()
    }
  }
  wakeModelPool()
  return provider
})
