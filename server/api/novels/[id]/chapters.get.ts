/** 读取小说的章节。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return getNovelChapters(novelId)
})
