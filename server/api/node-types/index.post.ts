import { nodeTypeCreateSchema } from '../../utils/validation'
import { createNodeType } from '../../utils/worksRepository'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeTypeCreateSchema.parse(data))

  return createNodeType(body)
})
