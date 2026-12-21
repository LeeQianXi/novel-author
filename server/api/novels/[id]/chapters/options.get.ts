/** 按关键词读取作品的章节选项，不返回正文。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const { query, limit } = await getValidatedQuery(event, data => chapterOptionQuerySchema.parse(data ?? {}))
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  return listChapterOptions(novelId, query, limit)
})
