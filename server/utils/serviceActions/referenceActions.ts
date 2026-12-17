/** 注册按角色权限检索和读取参考资料的动作。 */
import { z } from 'zod'
import type { RoleName } from '~/types/studio.ts'
import { actionService } from '../actionService.ts'
import { searchProjectEmbeddings } from '../embeddingService.ts'
import { getChapterDetail, getNode } from '../repository/worksRepository.ts'

/** 判断是否允许read 来源。
 * @param role - 角色
 * @param source - 来源
 */
function canReadSource(role: RoleName, source: string) {
  if (source === 'chapter') return role !== 'worldbuilding_manager' && role !== 'embedding'
  if (source === 'node') return role !== 'style_editor' && role !== 'embedding'
  return false
}

const REFERENCE_ROLES = [
  'lead_editor', 'author', 'continuity_reviewer', 'state_extractor', 'style_editor', 'worldbuilding_manager'
] as const

/** 注册参考资料 Actions。 */
export function registerReferenceActions() {
  actionService.register({
    name: 'search_task_references',
    title: '检索任务所需资料',
    description: '按当前任务需要检索作品中的前文或设定片段。查询应描述需要核实的线索。',
    inputSchema: z.strictObject({
      query: z.string().trim().min(1).max(2000),
      limit: z.number().int().min(1).max(8).default(5)
    }),
    allowedRoles: REFERENCE_ROLES,
    /** 按当前任务需要检索作品中的前文或设定片段。查询应描述需要核实的线索。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const result = await searchProjectEmbeddings(context.novelId, input.query, input.limit)
      return {
        available: result.available,
        reason: result.reason,
        results: result.results
          .filter(item => canReadSource(context.role, item.sourceType))
          .map(({ sourceType, sourceId, title, snippet }) => ({ sourceType, sourceId, title, snippet }))
      }
    }
  })

  actionService.register({
    name: 'read_reference',
    title: '读取资料详情',
    description: '按检索结果中的类型和 ID 读取所需的章节或设定详情。',
    inputSchema: z.strictObject({
      sourceType: z.enum(['chapter', 'node']),
      sourceId: z.string().min(1)
    }),
    allowedRoles: REFERENCE_ROLES,
    /** 按检索结果中的类型和 ID 读取所需的章节或设定详情。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (!canReadSource(context.role, input.sourceType)) throw new Error('未找到资料')
      if (input.sourceType === 'chapter') {
        const chapter = await getChapterDetail(input.sourceId)
        if (!chapter || chapter.projectId !== context.novelId) throw new Error('未找到资料')
        return { id: chapter.id, title: chapter.title, summary: chapter.summary, content: chapter.content }
      }
      const node = await getNode(input.sourceId)
      if (!node || node.projectId !== context.novelId) throw new Error('未找到资料')
      return { id: node.id, name: node.name, description: node.description, data: node.data }
    }
  })
}
