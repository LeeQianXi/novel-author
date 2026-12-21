/** 删除章节。 */
export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  if (!(await deleteChapter(chapterId))) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return { ok: true }
})
