/** 保存章节的关联关系。 */
import { chapterRelationsSchema, readIdParam } from '../../../utils/validation'
import { updateChapterRelations } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterRelationsSchema.parse(data ?? {}))
  const relations = await updateChapterRelations(chapterId, body)
  if (!relations) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return relations
})
