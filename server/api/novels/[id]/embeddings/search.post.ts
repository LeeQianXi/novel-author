import type { SemanticSearchResponse } from '../../../../../app/types/studio'
import { getStudioState } from '../../../../mock/state'
import { searchProjectEmbeddings } from '../../../../utils/embeddingService'
import { readIdParam, semanticSearchSchema } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!getStudioState().projects.some(project => project.id === projectId)) {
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
