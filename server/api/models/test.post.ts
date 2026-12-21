/** 提交模型的连接测试。 */
import { generateText } from 'ai'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(
    event,
    data => modelTestSchema.parse(data ?? {})
  )
  const startedAt = performance.now()
  try {
    const model = await resolveLanguageModel(body.model)
    const result = await generateText({
      model,
      prompt: 'hi',
      abortSignal: AbortSignal.timeout(30_000)
    })
    return {
      output: result.text.trim() || '模型返回了空文本',
      latencyMs: Math.round(performance.now() - startedAt)
    }
  } catch (error) {
    if (isError(error)) {
      throw error
    }
    throw createError({
      statusCode: 502,
      message: error instanceof Error && error.message ? error.message : '模型测试失败',
      cause: error
    })
  }
})
