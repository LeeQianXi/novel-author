/** 读取小说的章节的分页章节。 */
import { getChapterPage } from '../../../../utils/repository/worksRepository.ts'
import { chapterPageQuerySchema, readIdParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const query = await getValidatedQuery(event, data => chapterPageQuerySchema.parse(data))

  const result = await getChapterPage(projectId, query.volumeId, query.page, query.pageSize)
  if (!result) {
    throw createError({ statusCode: 404, statusMessage: '小说或卷不存在' })
  }
  return result
})
