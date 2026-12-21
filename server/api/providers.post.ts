/** 提交模型供应方。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => providerCreateSchema.parse(data))
  const provider = await createProvider(body)
  return provider
})
