import { updateChapterRelations } from '../../../mock/state'

export default defineEventHandler(async (event) => {
  const chapterId = getRouterParam(event, 'id')

  if (!chapterId) {
    throw createError({ statusCode: 400, statusMessage: '缺少章节 id' })
  }

  const body = await readBody<Parameters<typeof updateChapterRelations>[1]>(event)
  const relations = updateChapterRelations(chapterId, body ?? {})
  if (!relations) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return relations
})
