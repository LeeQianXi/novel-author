/** 更新模型供应方。 */
import { clearAllEmbeddings } from '../../utils/repository/embeddingRepository.ts'
import { getWorkspaceSettings } from '../../utils/repository/settingRepository.ts'
import { getProvider, updateProvider } from '../../utils/modelCatalog'
import { providerUpdateSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const body = await readValidatedBody(event, data => providerUpdateSchema.parse(data ?? {}))
  const previous = await getProvider(providerId)
  if (!previous) {
    throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
  }
  const provider = await updateProvider(providerId, body)
  if (!provider) {
    throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
  }
  if (previous.protocol !== provider.protocol || previous.baseUrl !== provider.baseUrl) {
    const settings = await getWorkspaceSettings()
    if (settings.embeddingProviderModel?.startsWith(`${providerId}:`)) {
      await clearAllEmbeddings()
    }
  }
  return provider
})
