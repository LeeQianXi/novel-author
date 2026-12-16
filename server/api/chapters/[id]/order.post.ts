import { moveChapterOrder } from '../../../mock/state'

export default defineEventHandler(async (event) => {
  const chapterId = getRouterParam(event, 'id')

  if (!chapterId) {
    throw createError({ statusCode: 400, statusMessage: '缺少章节 id' })
  }

  const body = await readBody<{ targetChapterId?: string, position?: string }>(event)
  if (!body?.targetChapterId || (body.position !== 'before' && body.position !== 'after')) {
    throw createError({ statusCode: 400, statusMessage: '章节排序参数无效' })
  }
  if (!moveChapterOrder(chapterId, body.targetChapterId, body.position)) {
    throw createError({ statusCode: 400, statusMessage: '章节排序失败' })
  }
  return { ok: true }
})
