/** 更新模型供应方。 */
import { clearProviderEmbeddings } from '../../utils/repository/embeddingRepository.ts'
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
    await clearProviderEmbeddings(providerId)
  }
  return provider
})
