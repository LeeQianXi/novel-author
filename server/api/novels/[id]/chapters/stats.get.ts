/** 读取小说的章节的章节统计。 */
import { getChapterStats } from '../../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')

  const stats = await getChapterStats(projectId)
  if (!stats) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return stats
})
