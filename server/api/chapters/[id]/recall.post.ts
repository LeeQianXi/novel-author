/** 提交章节的上下文召回。 */
import { recallChapterContext } from '../../../utils/embeddingService'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  try {
    const result = await recallChapterContext(chapterId)
    if (!result) {
      throw createError({ statusCode: 404, statusMessage: '章节不存在' })
    }
    return result
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      throw error
    }
    return {
      available: false,
      reason: error instanceof Error ? error.message : '章节上下文召回失败',
      modelId: null,
      results: []
    }
  }
})
