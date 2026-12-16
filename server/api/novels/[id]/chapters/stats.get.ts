import { getChapterStats } from '../../../../mock/state'
import { readIdParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')

  const stats = getChapterStats(projectId)
  if (!stats) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return stats
})
