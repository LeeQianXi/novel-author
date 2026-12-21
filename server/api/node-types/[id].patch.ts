/** 更新节点类型。 */
export default defineEventHandler(async (event) => {
  const typeId = await readIdParam(event, '节点类型')
  const body = await readValidatedBody(event, data => nodeTypeUpdateSchema.parse(data ?? {}))

  if (!(await updateNodeType(typeId, body))) {
    throw createError({ statusCode: 404, statusMessage: '节点类型不存在' })
  }

  return { ok: true }
})
