/** 读取小说的章节的分页章节。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const query = await getValidatedQuery(event, data => chapterPageQuerySchema.parse(data))

  const result = await getChapterPage(novelId, query.volumeId, query.page, query.pageSize)
  if (!result) {
    throw createError({ statusCode: 404, statusMessage: '小说或卷不存在' })
  }
  return result
})
