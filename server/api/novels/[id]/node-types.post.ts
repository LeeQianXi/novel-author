/** 提交小说的节点类型。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const body = await readValidatedBody(event, data => nodeTypeCreateSchema.parse(data))

  return createNodeType({ novelId, ...body })
})
