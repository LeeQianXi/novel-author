/** 删除设定节点。 */
import { readIdParam } from '../../utils/validation'
import { deleteNode } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const nodeId = await readIdParam(event, '节点')

  if (!(await deleteNode(nodeId))) {
    throw createError({ statusCode: 404, statusMessage: '节点不存在' })
  }
  return { ok: true }
})
