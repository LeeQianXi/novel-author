/** 读取作品级工具集开关配置。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return getNovelToolsets(novelId)
})
