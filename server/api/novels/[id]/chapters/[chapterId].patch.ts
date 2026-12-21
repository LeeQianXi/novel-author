/** 更新章节。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')
  const existing = await getChapterDetail(chapterId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  const body = await readValidatedBody(event, data => chapterUpdateSchema.parse(data ?? {}))
  const chapter = await updateChapter(chapterId, body)

  if (!chapter) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }

  scheduleSourceEmbeddingRefresh('chapter', chapterId)
  return { chapter }
})
