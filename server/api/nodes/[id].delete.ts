import { removeNode } from '../../mock/state'
import { readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const nodeId = await readIdParam(event, '节点')

  if (!removeNode(nodeId)) {
    throw createError({ statusCode: 404, statusMessage: '节点不存在' })
  }

  return { ok: true }
})
