import { updateNode } from '../../mock/state'
import { scheduleSourceEmbeddingRefresh } from '../../utils/embeddingService'
import { nodeUpdateSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const nodeId = await readIdParam(event, '节点')
  const body = await readValidatedBody(event, data => nodeUpdateSchema.parse(data ?? {}))
  const node = updateNode(nodeId, body)

  if (!node) {
    throw createError({ statusCode: 404, statusMessage: '节点不存在' })
  }

  scheduleSourceEmbeddingRefresh('node', nodeId)
  return node
})
