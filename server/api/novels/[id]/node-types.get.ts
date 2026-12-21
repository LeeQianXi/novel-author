/** 读取小说的节点类型。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return listNodeTypes(novelId)
})
