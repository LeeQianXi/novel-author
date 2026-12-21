/** 提交章节的顺序。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')
  const existing = await getChapterDetail(chapterId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  const body = await readValidatedBody(event, data => chapterOrderSchema.parse(data))
  if (!(await moveChapterOrder(chapterId, body.targetChapterId, body.position))) {
    throw createError({ statusCode: 400, message: '章节排序失败' })
  }
  return { ok: true }
})
