import { addProvider } from '../mock/state'
import { providerCreateSchema } from '../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => providerCreateSchema.parse(data))
  const provider = addProvider(body)
  if (!provider) {
    throw createError({ statusCode: 400, statusMessage: 'Provider 创建失败' })
  }
  return provider
})
