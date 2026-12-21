/** 读取章节。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')

  const chapter = await getChapterDetail(chapterId)
  if (!chapter || chapter.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  return chapter
})
