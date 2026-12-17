/** 提交设定节点。 */
import { scheduleSourceEmbeddingRefresh } from '../../utils/embeddingService'
import { nodeCreateSchema } from '../../utils/validation'
import { createNode } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeCreateSchema.parse(data))
  const node = await createNode(body)
  scheduleSourceEmbeddingRefresh('node', node.id)
  return node
})
