/** 提交设定节点。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeCreateSchema.parse(data))
  const node = await createNode(body)
  scheduleSourceEmbeddingRefresh('node', node.id)
  return node
})
