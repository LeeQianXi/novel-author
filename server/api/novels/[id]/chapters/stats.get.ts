import { getChapterStats } from '../../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, statusMessage: '缺少小说 id' })
  }

  const stats = getChapterStats(projectId)
  if (!stats) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return stats
})
