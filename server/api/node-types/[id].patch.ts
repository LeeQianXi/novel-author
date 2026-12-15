import { updateNodeType } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const typeId = getRouterParam(event, 'id')

  if (!typeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少节点类型 id' })
  }

  const body = await readBody<Parameters<typeof updateNodeType>[1]>(event)

  if (!updateNodeType(typeId, body ?? {})) {
    throw createError({ statusCode: 404, statusMessage: '节点类型不存在' })
  }

  return { ok: true }
})
