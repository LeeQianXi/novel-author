import { removeLevel } from '../../mock/state'

export default defineEventHandler((event) => {
  const levelId = getRouterParam(event, 'id')

  if (!levelId) {
    throw createError({ statusCode: 400, statusMessage: '缺少层级 id' })
  }

  const result = removeLevel(levelId)
  if (!result) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }

  return { ok: true, removedNodes: result.removedNodes }
})
