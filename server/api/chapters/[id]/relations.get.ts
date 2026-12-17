/** 读取章节的关联关系。 */
import { readIdParam } from '../../../utils/validation'
import { getChapterRelations } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  const relations = await getChapterRelations(chapterId)
  if (!relations) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return relations
})
