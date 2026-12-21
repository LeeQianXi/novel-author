/** 提交小说的设定节点。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const body = await readValidatedBody(event, data => nodeCreateSchema.parse(data))
  const node = await createNode({ novelId, ...body })
  scheduleSourceEmbeddingRefresh('node', node.id)
  return node
})
