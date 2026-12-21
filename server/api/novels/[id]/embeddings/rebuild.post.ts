/** 提交小说的向量索引的重建。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const status = await getEmbeddingIndexStatus(novelId)
  if (!status) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  if (!status.configured) {
    throw createError({
      statusCode: 400,
      message: status.reason ?? '向量化模型未配置'
    })
  }
  const next = await rebuildNovelEmbeddings(novelId)
  if (!next) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  return next
})
