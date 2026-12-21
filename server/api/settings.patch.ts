/** 更新工作台全局设置。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => workspaceSettingsUpdateSchema.parse(data ?? {}))
  if (body.embeddingProviderModel) {
    const model = await getModel(body.embeddingProviderModel)
    if (!model) {
      throw createError({ statusCode: 400, statusMessage: '向量化模型不存在' })
    }
    if (!model.caps.includes('Embedding')) {
      throw createError({ statusCode: 400, statusMessage: '向量化配置只能选择 Embedding 模型' })
    }
  }
  const previous = await getWorkspaceSettings()
  const next = await updateWorkspaceSettings(body)
  if (body.embeddingProviderModel !== undefined && next.embeddingProviderModel !== previous.embeddingProviderModel) {
    await clearAllEmbeddings()
  }
  return next
})
