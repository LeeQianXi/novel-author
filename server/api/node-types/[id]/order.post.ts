/** 提交节点类型的顺序。 */
import { nodeTypeOrderSchema, readIdParam } from '../../../utils/validation'
import { moveNodeTypeOrder } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const typeId = await readIdParam(event, '节点类型')
  const body = await readValidatedBody(event, data => nodeTypeOrderSchema.parse(data))
  if (!(await moveNodeTypeOrder(typeId, body.targetTypeId, body.position))) {
    throw createError({ statusCode: 400, statusMessage: '节点类型排序失败' })
  }
  return { ok: true }
})
