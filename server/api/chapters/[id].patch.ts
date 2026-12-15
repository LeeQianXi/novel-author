import { updateChapter } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const chapterId = getRouterParam(event, 'id')

  if (!chapterId) {
    throw createError({ statusCode: 400, statusMessage: '缺少章节 id' })
  }

  const body = await readBody<Parameters<typeof updateChapter>[1]>(event)
  const chapter = updateChapter(chapterId, body ?? {})

  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }

  return { chapter }
})
