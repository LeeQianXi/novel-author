import { removeNodeType } from '../../mock/state'

export default defineEventHandler((event) => {
  const typeId = getRouterParam(event, 'id')

  if (!typeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少节点类型 id' })
  }

  if (!removeNodeType(typeId)) {
    throw createError({ statusCode: 409, statusMessage: '类型不存在或仍有节点引用' })
  }

  return { ok: true }
})
