import { getContinueChapter } from '../../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, statusMessage: '缺少小说 id' })
  }
  return getContinueChapter(projectId)
})
