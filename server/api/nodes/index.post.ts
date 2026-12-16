import { addNode } from '../../mock/state'
import { nodeCreateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeCreateSchema.parse(data))
  return addNode(body)
})
