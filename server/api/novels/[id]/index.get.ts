/** 读取小说。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const novel = await getNovel(novelId)

  if (!novel) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  return novel
})
