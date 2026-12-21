/** 更新模型池条目的副本数。 */
export default defineEventHandler(async (event) => {
  const id = await readIdParam(event, '模型池条目')
  const body = await readValidatedBody(event, data => modelPoolUpdateSchema.parse(data ?? {}))
  const updated = await updateModelPoolEntry(id, body)
  if (!updated) {
    throw createError({ statusCode: 404, message: '模型池条目不存在' })
  }
  wakeModelPool()
  return { ok: true }
})
