/** 提交小说的向量索引的语义检索。 */
import type { SemanticSearchResponse } from '../../../../../app/types/studio'
import { searchProjectEmbeddings } from '../../../../utils/embeddingService'
import { projectExists } from '../../../../utils/repository/worksRepository.ts'
import { readIdParam, semanticSearchSchema } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  const body = await readValidatedBody(event, data => semanticSearchSchema.parse(data))

  try {
    return await searchProjectEmbeddings(projectId, body.query, body.limit)
  } catch (error) {
    return {
      available: false,
      reason: error instanceof Error ? error.message : '语义检索失败',
      modelId: null,
      results: []
    } satisfies SemanticSearchResponse
  }
})
