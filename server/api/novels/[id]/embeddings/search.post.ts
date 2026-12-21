/** 提交小说的向量索引的语义检索。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  const body = await readValidatedBody(event, data => semanticSearchSchema.parse(data))

  try {
    return await searchNovelEmbeddings(novelId, body.query, body.limit)
  } catch (error) {
    return {
      available: false,
      reason: error instanceof Error ? error.message : '语义检索失败',
      modelId: null,
      results: []
    } satisfies SemanticSearchResponseDto
  }
})
