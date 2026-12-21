/** 提交小说的向量索引的语义检索。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  const body = await readValidatedBody(event, data => semanticSearchSchema.parse(data))
  return await searchNovelEmbeddings(novelId, body.query, body.limit)
})
