/** 提交小说的章节。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')

  const novel = await getNovel(novelId)
  if (!novel) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => chapterCreateSchema.parse(data ?? {}))
  if (body.volumeId && !novel.volumes.some(volume => volume.id === body.volumeId)) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不存在' })
  }

  const chapter = await addChapter(novelId, body)
  if (!chapter) {
    throw createError({ statusCode: 400, statusMessage: '小说没有可用的卷' })
  }
  scheduleSourceEmbeddingRefresh('chapter', chapter.id)
  return chapter
})
