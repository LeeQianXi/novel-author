/** 删除设定节点。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const nodeId = readRouteParam(event, 'nodeId', '节点')
  const existing = await getNode(nodeId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '节点不存在' })
  }

  if (!(await deleteNode(nodeId))) {
    throw createError({ statusCode: 404, message: '节点不存在' })
  }
  return { ok: true }
})
