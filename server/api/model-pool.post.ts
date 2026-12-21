/** 添加全局模型池条目。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => modelPoolCreateSchema.parse(data))
  const created = await createModelPoolEntry(body)
  wakeModelPool()
  return created
})
