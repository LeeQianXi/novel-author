/** 读取小说的设定节点。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return listNodes(novelId)
})
