import { updateChapterRelations } from '../../../mock/state'
import { chapterRelationsSchema, readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterRelationsSchema.parse(data ?? {}))
  const relations = updateChapterRelations(chapterId, body)
  if (!relations) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return relations
})
