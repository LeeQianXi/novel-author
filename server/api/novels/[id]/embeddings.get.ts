/** 读取小说的向量索引。 */
import { getEmbeddingIndexStatus } from '../../../utils/embeddingService'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const status = await getEmbeddingIndexStatus(projectId)
  if (!status) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return status
})
