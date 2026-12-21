/** 提交节点类型的顺序。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const typeId = readRouteParam(event, 'typeId', '节点类型')
  const body = await readValidatedBody(event, data => nodeTypeOrderSchema.parse(data))
  const types = await listNodeTypes(novelId)
  if (!types.some(type => type.id === typeId) || !types.some(type => type.id === body.targetTypeId)) {
    throw createError({ statusCode: 400, message: '节点类型排序失败' })
  }
  if (!(await moveNodeTypeOrder(typeId, body.targetTypeId, body.position))) {
    throw createError({ statusCode: 400, message: '节点类型排序失败' })
  }
  return { ok: true }
})
