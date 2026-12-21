/** 读取章节的关联关系。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const chapterId = readRouteParam(event, 'chapterId', '章节')
  const existing = await getChapterDetail(chapterId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }

  const relations = await getChapterRelations(chapterId)
  if (!relations) {
    throw createError({ statusCode: 404, message: '章节不存在' })
  }
  return relations
})
