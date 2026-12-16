import { updateProvider } from '../../utils/modelCatalog'
import { providerUpdateSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const body = await readValidatedBody(event, data => providerUpdateSchema.parse(data ?? {}))
  const provider = await updateProvider(providerId, body)
  if (!provider) {
    throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
  }
  return provider
})
