/** 提交章节的顺序。 */
export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterOrderSchema.parse(data))
  if (!(await moveChapterOrder(chapterId, body.targetChapterId, body.position))) {
    throw createError({ statusCode: 400, statusMessage: '章节排序失败' })
  }
  return { ok: true }
})
