/** 添加全局模型池条目。 */
import { createModelPoolEntry } from '../utils/repository/modelPoolRepository.ts'
import { modelPoolCreateSchema } from '../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => modelPoolCreateSchema.parse(data))
  return createModelPoolEntry(body)
})
