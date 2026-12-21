/** 更新节点类型。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const typeId = readRouteParam(event, 'typeId', '节点类型')
  const types = await listNodeTypes(novelId)
  if (!types.some(type => type.id === typeId)) {
    throw createError({ statusCode: 404, message: '节点类型不存在' })
  }
  const body = await readValidatedBody(event, data => nodeTypeUpdateSchema.parse(data ?? {}))

  if (!(await updateNodeType(typeId, body))) {
    throw createError({ statusCode: 404, message: '节点类型不存在' })
  }

  return { ok: true }
})
