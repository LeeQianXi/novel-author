import { readIdParam } from '../../../utils/validation'
import { getPreviousChapterCandidates } from '../../../utils/worksRepository'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  const candidates = await getPreviousChapterCandidates(chapterId)
  if (!candidates) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return candidates
})
