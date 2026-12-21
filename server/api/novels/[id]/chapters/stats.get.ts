/** 读取小说的章节的章节统计。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')

  const stats = await getChapterStats(novelId)
  if (!stats) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return stats
})
