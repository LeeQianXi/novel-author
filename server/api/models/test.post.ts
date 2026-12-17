/** 提交模型的连接测试。 */
import { generateText } from 'ai'
import { z } from 'zod'
import { resolveLanguageModel } from '../../utils/languageModel'

const testSchema = z.object({
  model: z.string().trim().min(1, '模型不能为空')
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(
    event,
    data => testSchema.parse(data ?? {})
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
      ok: true,
      output: result.text.trim() || '模型返回了空文本',
      latencyMs: Math.round(performance.now() - startedAt)
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : '模型测试失败',
      latencyMs: Math.round(performance.now() - startedAt)
    }
  }
})
