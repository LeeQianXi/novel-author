/** 读取小说的工单。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, statusMessage: '未找到小说' })
  }
  return getGoalsData(novelId)
})
