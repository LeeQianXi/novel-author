import { addNode } from '../../mock/state'
import { scheduleSourceEmbeddingRefresh } from '../../utils/embeddingService'
import { nodeCreateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeCreateSchema.parse(data))
  const node = addNode(body)
  scheduleSourceEmbeddingRefresh('node', node.id)
  return node
})
