import { removeNode } from '../../mock/state'

export default defineEventHandler((event) => {
  const nodeId = getRouterParam(event, 'id')

  if (!nodeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少节点 id' })
  }

  if (!removeNode(nodeId)) {
    throw createError({ statusCode: 404, statusMessage: '节点不存在' })
  }

  return { ok: true }
})
