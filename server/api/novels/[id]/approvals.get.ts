/** 读取小说的审批。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return listApprovals(novelId)
})
