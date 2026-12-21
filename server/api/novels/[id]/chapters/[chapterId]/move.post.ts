/** 提交章节的移动。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')
  const existing = await getChapterDetail(chapterId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  const body = await readValidatedBody(event, data => chapterMoveSchema.parse(data))

  const moved = await moveChapter(chapterId, body.targetVolumeId)
  if (!moved) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  return moved
})
