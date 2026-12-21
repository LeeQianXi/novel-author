/** 读取章节的前文章节候选。 */
export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  const candidates = await getPreviousChapterCandidates(chapterId)
  if (!candidates) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return candidates
})
