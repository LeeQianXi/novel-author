import { removeLevel } from '../../mock/state'
import { readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const levelId = await readIdParam(event, '层级')

  const result = removeLevel(levelId)
  if (!result) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }

  return { ok: true, removedNodes: result.removedNodes }
})
