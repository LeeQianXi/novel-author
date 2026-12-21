/** 注册小说语义检索动作。 */
import { z } from 'zod'

/** 注册小说 检索 Actions。 */
export function registerNovelSearchActions() {
  actionService.register({
    name: 'search_novel',
    title: '作品语义检索',
    description: '按语义检索当前作品的章节和世界观节点，返回最相关片段的来源类型、来源 ID、标题、片段内容与相似度分数；适合查找人物、设定与前文线索。',
    inputSchema: z.strictObject({
      query: z.string().trim().min(1, '检索内容为空').max(2000, '检索内容最多 2000 字符').describe('检索问题或线索描述，将用语义相似度匹配章节与节点片段'),
      limit: z.number().int().min(1).max(20, 'limit 范围需为 1–20').default(8).describe('返回片段数量上限，1–20，默认 8')
    }),
    allowedIdentities: AGENT_IDENTITIES,
    toolset: 'novel_search',
    /** 按语义检索当前作品的章节和世界观节点，返回最相关片段的来源类型、来源 ID、标题、片段内容与相似度分数；适合查找人物、设定与前文线索。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const result = await searchNovelEmbeddings(
        context.novelId,
        input.query,
        input.limit
      )
      return {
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
