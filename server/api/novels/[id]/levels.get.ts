/** 读取小说的设定层级。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return listLevels(novelId)
})
