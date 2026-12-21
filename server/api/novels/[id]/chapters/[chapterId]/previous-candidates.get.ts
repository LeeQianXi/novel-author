/** 读取章节的前文章节候选。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')
  const existing = await getChapterDetail(chapterId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }

  const candidates = await getPreviousChapterCandidates(chapterId)
  if (!candidates) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  return candidates
})
