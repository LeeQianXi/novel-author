/** 提交章节的上下文召回。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')
  const existing = await getChapterDetail(chapterId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  const result = await recallChapterContext(chapterId)
  if (!result) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  return result
})
