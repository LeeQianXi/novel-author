/** 读取全局模型池，可按角色过滤。 */
export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, data => modelPoolListQuerySchema.parse(data ?? {}))
  return listModelPool(query.role)
})
