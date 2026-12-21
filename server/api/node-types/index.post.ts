/** 提交节点类型。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeTypeCreateSchema.parse(data))

  return createNodeType(body)
})
