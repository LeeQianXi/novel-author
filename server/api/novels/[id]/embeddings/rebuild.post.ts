/** 提交小说的向量索引的重建。 */
import {
  getEmbeddingIndexStatus,
  rebuildProjectEmbeddings
} from '../../../../utils/embeddingService'
import { readIdParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const status = await getEmbeddingIndexStatus(projectId)
  if (!status) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  if (!status.configured) {
    throw createError({
      statusCode: 400,
      statusMessage: status.reason ?? '向量化模型未配置'
    })
  }

  try {
    const next = await rebuildProjectEmbeddings(projectId)
    if (!next) {
      throw createError({ statusCode: 404, statusMessage: '小说不存在' })
    }
    return next
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 502,
      statusMessage: error instanceof Error ? error.message : '重建向量索引失败'
    })
  }
})
