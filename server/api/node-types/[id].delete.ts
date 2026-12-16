import { removeNodeType } from '../../mock/state'
import { readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const typeId = await readIdParam(event, '节点类型')

  if (!removeNodeType(typeId)) {
    throw createError({ statusCode: 409, statusMessage: '类型不存在或仍有节点引用' })
  }

  return { ok: true }
})
