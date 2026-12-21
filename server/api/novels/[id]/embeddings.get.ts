/** 读取小说的向量索引。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const status = await getEmbeddingIndexStatus(novelId)
  if (!status) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return status
})
