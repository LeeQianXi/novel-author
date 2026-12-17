/** 注册小说语义检索动作。 */
import { z } from 'zod'
import { SCHEDULING_MEMBER_ROLES } from '~/types/scheduling.ts'
import { actionService } from '../actionService.ts'
import { searchProjectEmbeddings } from '../embeddingService.ts'

/** 注册小说 检索 Actions。 */
export function registerNovelSearchActions() {
  actionService.register({
    name: 'search_novel',
    title: '作品语义检索',
    description: '按语义检索当前作品的章节和世界观节点，返回最相关的片段，适合查找人物、设定和前文线索。',
    inputSchema: z.strictObject({
      query: z.string().trim().min(1, '检索内容为空').max(2000, '检索内容过长'),
      limit: z.number().int().min(1).max(20, 'limit 最大为 20').default(8)
    }),
    allowedRoles: SCHEDULING_MEMBER_ROLES,
    /** 按语义检索当前作品的章节和世界观节点，返回最相关的片段，适合查找人物、设定和前文线索。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const result = await searchProjectEmbeddings(
        context.novelId,
        input.query,
        input.limit
      )
      return {
        available: result.available,
        reason: result.reason,
        results: result.results.map(item => ({
          sourceType: item.sourceType,
          sourceId: item.sourceId,
          title: item.title,
          snippet: item.snippet,
          score: item.score
        }))
      }
    }
  })

  return actionService
}
