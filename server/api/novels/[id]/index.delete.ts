/** 删除小说。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await deleteNovel(novelId))) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  return { ok: true } satisfies OkDto
})
