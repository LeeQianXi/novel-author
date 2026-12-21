/** 更新设定节点。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const nodeId = readRouteParam(event, 'nodeId', '节点')
  const existing = await getNode(nodeId)
  if (!existing || existing.novelId !== novelId) {
    throw createError({ statusCode: 404, message: '节点不存在' })
  }
  const body = await readValidatedBody(event, data => nodeUpdateSchema.parse(data ?? {}))
  const node = await updateNode(nodeId, body)

  if (!node) {
    throw createError({ statusCode: 404, message: '节点不存在' })
  }

  scheduleSourceEmbeddingRefresh('node', nodeId)
  return node
})
