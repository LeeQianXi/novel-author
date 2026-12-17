/** 更新章节。 */
import { scheduleSourceEmbeddingRefresh } from '../../utils/embeddingService'
import { chapterUpdateSchema, readIdParam } from '../../utils/validation'
import { updateChapter } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterUpdateSchema.parse(data ?? {}))
  const chapter = await updateChapter(chapterId, body)

  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }

  scheduleSourceEmbeddingRefresh('chapter', chapterId)
  return { chapter }
})
