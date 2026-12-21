/** 读取小说的任务。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return listNovelTasks(novelId)
})
