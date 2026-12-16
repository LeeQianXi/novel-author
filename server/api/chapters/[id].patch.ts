import { updateChapter } from '../../mock/state'
import { scheduleSourceEmbeddingRefresh } from '../../utils/embeddingService'
import { chapterUpdateSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterUpdateSchema.parse(data ?? {}))
  const chapter = updateChapter(chapterId, body)

  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }

  scheduleSourceEmbeddingRefresh('chapter', chapterId)
  return { chapter }
})
