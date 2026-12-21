/** 更新小说。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')

  const currentNovel = await getNovel(novelId)
  if (!currentNovel) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => novelUpdateSchema.parse(data ?? {}))
  const novel = await updateNovel(novelId, body)
  if (!novel) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return novel
})
