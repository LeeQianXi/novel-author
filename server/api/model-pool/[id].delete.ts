/** 删除模型池条目。 */
export default defineEventHandler(async (event) => {
  const id = await readIdParam(event, '模型池条目')
  const removed = await deleteModelPoolEntry(id)
  if (!removed) {
    throw createError({ statusCode: 404, statusMessage: '模型池条目不存在' })
  }
  return { ok: true }
})
