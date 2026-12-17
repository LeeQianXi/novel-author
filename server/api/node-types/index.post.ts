/** 提交节点类型。 */
import { nodeTypeCreateSchema } from '../../utils/validation'
import { createNodeType } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeTypeCreateSchema.parse(data))

  return createNodeType(body)
})
