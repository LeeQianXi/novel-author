/** 读取小说的章节的续写章节。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return getContinueChapter(novelId)
})
