import { getPreviousChapterCandidates } from '../../../mock/state'

export default defineEventHandler((event) => {
  const chapterId = getRouterParam(event, 'id')

  if (!chapterId) {
    throw createError({ statusCode: 400, statusMessage: '缺少章节 id' })
  }

  const candidates = getPreviousChapterCandidates(chapterId)
  if (!candidates) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return candidates
})
