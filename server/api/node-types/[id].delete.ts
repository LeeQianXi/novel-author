import { readIdParam } from '../../utils/validation'
import { deleteNodeType } from '../../utils/worksRepository'

export default defineEventHandler(async (event) => {
  const typeId = await readIdParam(event, '节点类型')

  if (!(await deleteNodeType(typeId))) {
    throw createError({ statusCode: 409, statusMessage: '类型不存在或仍有节点引用' })
  }

  return { ok: true }
})
