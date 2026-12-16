import { submitChapter } from '../../../mock/state'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  if (!submitChapter(chapterId)) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }

  return { ok: true }
})
