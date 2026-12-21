/** 删除节点类型。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const typeId = readRouteParam(event, 'typeId', '节点类型')
  const types = await listNodeTypes(novelId)
  if (!types.some(type => type.id === typeId)) {
    throw createError({ statusCode: 409, message: '类型不存在或仍有节点引用' })
  }

  if (!(await deleteNodeType(typeId))) {
    throw createError({ statusCode: 409, message: '类型不存在或仍有节点引用' })
  }

  return { ok: true }
})
