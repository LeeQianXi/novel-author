/** 读取全局模型池，可按角色过滤。 */
import { listModelPool } from '../utils/repository/modelPoolRepository.ts'
import { modelPoolListQuerySchema } from '../utils/validation'

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, data => modelPoolListQuerySchema.parse(data ?? {}))
  return listModelPool(query.role)
})
