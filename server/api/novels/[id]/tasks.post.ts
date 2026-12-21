/** 为小说创建任务并直接加入执行队列。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, message: '未找到小说' })
  }
  const body = await readValidatedBody(event, data => taskCreateSchema.parse(data))
  const created = await pushNovelTask({
    novelId,
    title: body.title,
    brief: body.brief,
    chapterId: body.chapterId ?? null
  })
  wakeModelPool()
  return created
})
