import { updateNode } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const nodeId = getRouterParam(event, 'id')

  if (!nodeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少节点 id' })
  }

  const body = await readBody<Parameters<typeof updateNode>[1]>(event)

  if (!updateNode(nodeId, body ?? {})) {
    throw createError({ statusCode: 404, statusMessage: '节点不存在' })
  }

  return { ok: true }
})
