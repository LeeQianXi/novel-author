/** 注册小说资料读取动作。 */
import { z } from 'zod'
import { AGENT_IDENTITIES } from '~/types/enums.ts'
import { pool } from '../../database/client.ts'
import { actionService } from '../actionService.ts'
import {
  getChapterDetail,
  getChapterRelations,
  getNode
} from '../repository/worksRepository.ts'

const READ_IDENTITIES = AGENT_IDENTITIES
const pageSchema = z.number().int().min(1).default(1)
const limitSchema = z.number().int().min(1).max(20, 'limit 最大为 20').default(20)
const chapterLimitSchema = z.number().int().min(1).max(50, 'limit 最大为 50').default(20)

/** 注册小说 Read Actions。 */
export function registerNovelReadActions() {
  actionService.register({
    name: 'get_novel_overview',
    title: '作品概览',
    description: '读取作品概览：标题、状态、简介，以及最多前 5 卷的卷 ID、卷名称、卷描述和卷内章节数量；用于确认作品背景与卷结构。',
    inputSchema: z.strictObject({}),
    allowedIdentities: READ_IDENTITIES,
    /** 读取作品概览：标题、状态、简介，以及最多前 5 卷的卷 ID、卷名称、卷描述和卷内章节数量；用于确认作品背景与卷结构。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      const novel = await pool.query<{
        /** 内部ID。 */
        internalId: number
        /** 标题。 */
        title: string
        /** 状态。 */
        status: string
        /** 前情提要。 */
        premise: string
      }>(
        `select id as "internalId", title, status, summary as premise
         from novel
         where external_id = $1
         limit 1`,
        [context.novelId]
      )
      const row = novel.rows[0]
      if (!row) {
        throw new Error('未找到作品')
      }
      const volumes = await pool.query<{
        /** ID。 */
        id: number
        /** 标题。 */
        title: string
        /** 描述。 */
        description: string | null
        /** 章节数。 */
        chapterCount: number
      }>(
        `with selected_volumes as (
           select id, title, description, sort_order
           from volume
           where novel_id = $1
           order by sort_order asc, id asc
           limit $2
         )
         select v.id, v.title, v.description,
           (select count(*)::int from chapter_volume cv where cv.volume_id = v.id) as "chapterCount"
         from selected_volumes v
         order by v.sort_order asc, v.id asc`,
        [row.internalId, 5]
      )
      return {
        title: row.title,
        status: row.status,
        premise: row.premise,
        volumes: volumes.rows.map(volume => ({
          id: String(volume.id),
          title: volume.title,
          description: volume.description,
          chapterCount: volume.chapterCount
        }))
      }
    }
  })

  actionService.register({
    name: 'list_novel_volumes',
    title: '卷列表',
    description: '分页读取作品下的卷列表，包括卷 ID、标题、说明和状态；limit 最大为 20。',
    inputSchema: z.strictObject({
      page: pageSchema,
      limit: limitSchema
    }),
    allowedIdentities: READ_IDENTITIES,
    /** 分页读取作品下的卷列表，包括卷 ID、标题、说明和状态；limit 最大为 20。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const novel = await pool.query<{ internalId: number }>(
        'select id as "internalId" from novel where external_id = $1 limit 1',
        [context.novelId]
      )
      const row = novel.rows[0]
      if (!row) {
        throw new Error('未找到作品')
      }
      const totalResult = await pool.query<{ total: number }>(
        'select count(*)::int as total from volume where novel_id = $1',
        [row.internalId]
      )
      const offset = (input.page - 1) * input.limit
      const volumes = await pool.query<{
        /** ID。 */
        id: number
        /** 标题。 */
        title: string
        /** 描述。 */
        description: string | null
        /** 状态。 */
        status: string
      }>(
        `select v.id, v.title, v.description, v.status
         from volume v
         where v.novel_id = $1
         order by v.sort_order asc, v.id asc
         limit $2 offset $3`,
        [row.internalId, input.limit, offset]
      )
      return {
        total: totalResult.rows[0]?.total ?? 0,
        page: input.page,
        limit: input.limit,
        volumes: volumes.rows.map(volume => ({
          id: String(volume.id),
          title: volume.title,
          description: volume.description,
          status: volume.status
        }))
      }
    }
  })

  actionService.register({
    name: 'list_volume_chapters',
    title: '卷内章节列表',
    description: '分页读取指定卷内的章节，返回章节 ID、标题和摘要；limit 最大为 50。',
    inputSchema: z.strictObject({
      volumeId: z.string().min(1).describe('卷 ID，先通过 list_novel_volumes 获取'),
      page: pageSchema,
      limit: chapterLimitSchema
    }),
    allowedIdentities: READ_IDENTITIES,
    /** 分页读取指定卷内的章节，返回章节 ID、标题和摘要；limit 最大为 50。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const volume = await pool.query<{ id: number }>(
        `select v.id
         from volume v
         join novel n on n.id = v.novel_id
         where n.external_id = $1 and v.id::text = $2
         limit 1`,
        [context.novelId, input.volumeId]
      )
      const volumeId = volume.rows[0]?.id
      if (!volumeId) {
        throw new Error('未找到卷')
      }
      const totalResult = await pool.query<{ total: number }>(
        'select count(*)::int as total from chapter_volume where volume_id = $1',
        [volumeId]
      )
      const offset = (input.page - 1) * input.limit
      const chapters = await pool.query<{
        /** ID。 */
        id: number
        /** 标题。 */
        title: string
        /** 摘要。 */
        summary: string
      }>(
        `select c.id, c.title, c.summary
         from chapter_volume cv
         join chapter c on c.id = cv.chapter_id
         where cv.volume_id = $1
         order by cv.sort_order asc, c.id asc
         limit $2 offset $3`,
        [volumeId, input.limit, offset]
      )
      return {
        total: totalResult.rows[0]?.total ?? 0,
        page: input.page,
        limit: input.limit,
        items: chapters.rows.map(chapter => ({
          id: String(chapter.id),
          title: chapter.title,
          summary: chapter.summary
        }))
      }
    }
  })

  actionService.register({
    name: 'get_chapter_detail',
    title: '章节详情',
    description: '读取单个章节的完整信息，包括标题、状态、摘要和正文。',
    inputSchema: z.strictObject({
      chapterId: z.string().min(1).describe('章节 ID，先通过 list_volume_chapters 获取')
    }),
    allowedIdentities: READ_IDENTITIES,
    /** 读取单个章节的完整信息，包括标题、状态、摘要和正文。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const chapter = await getChapterDetail(input.chapterId)
      if (!chapter || chapter.projectId !== context.novelId) {
        throw new Error('未找到章节')
      }
      return {
        id: chapter.id,
        title: chapter.title,
        status: chapter.status,
        summary: chapter.summary,
        content: chapter.content
      }
    }
  })

  actionService.register({
    name: 'get_chapter_relations',
    title: '章节前文与关联节点',
    description: '读取章节的前文章节摘要和关联节点，用于保持上下文连续。',
    inputSchema: z.strictObject({
      chapterId: z.string().min(1).describe('章节 ID，先通过 list_volume_chapters 获取')
    }),
    allowedIdentities: READ_IDENTITIES,
    /** 读取章节的前文章节摘要和关联节点，用于保持上下文连续。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const chapter = await pool.query<{ id: number }>(
        `select c.id
         from chapter c
         join novel n on n.id = c.novel_id
         where n.external_id = $1 and c.id::text = $2
         limit 1`,
        [context.novelId, input.chapterId]
      )
      if (!chapter.rows[0]) {
        throw new Error('未找到章节')
      }
      const relations = await getChapterRelations(input.chapterId)
      if (!relations) {
        throw new Error('未找到章节')
      }
      const previousIds = relations.previousChapterIds
      const previousChapters = previousIds.length
        ? await pool.query<{ id: number, title: string, summary: string }>(
            `select c.id, c.title, c.summary
             from chapter c
             where c.id::text = any($1::text[])`,
            [previousIds]
          )
        : { rows: [] }
      const nodeIds = relations.nodeRelations.map(item => item.nodeId)
      const nodes = nodeIds.length
        ? await pool.query<{ id: number, name: string, description: string | null }>(
            `select n.id, n.name, n.description
             from node n
             where n.id::text = any($1::text[])`,
            [nodeIds]
          )
        : { rows: [] }
      const nodesById = new Map(nodes.rows.map(node => [String(node.id), node]))
      const previousChaptersById = new Map(previousChapters.rows.map(item => [String(item.id), item]))
      return {
        previousChapters: previousIds
          .map(id => previousChaptersById.get(String(id)))
          .filter((item): item is { id: number, title: string, summary: string } => Boolean(item))
          .map(item => ({
            id: String(item.id),
            title: item.title,
            summary: item.summary
          })),
        nodes: relations.nodeRelations
          .map((relation) => {
            const node = nodesById.get(String(relation.nodeId))
            return node
              ? {
                  id: String(node.id),
                  title: node.name,
                  description: node.description
                }
              : null
          })
          .filter((item): item is { id: string, title: string, description: string | null } => Boolean(item))
      }
    }
  })

  actionService.register({
    name: 'get_novel_node',
    title: '节点详情',
    description: '读取单个世界观节点的名称、说明和字段数据。',
    inputSchema: z.strictObject({
      nodeId: z.string().min(1).describe('节点 ID，先通过语义检索获取')
    }),
    allowedIdentities: READ_IDENTITIES,
    /** 读取单个世界观节点的名称、说明和字段数据。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const node = await getNode(input.nodeId)
      if (!node || node.projectId !== context.novelId) {
        throw new Error('未找到节点')
      }
      return {
        id: node.id,
        name: node.name,
        description: node.description,
        data: node.data
      }
    }
  })

  actionService.register({
    name: 'list_novel_validation_rules',
    title: '校验规则',
    description: '读取作品的校验规则；默认返回启用规则，传入 includeDisabled 可读取全部规则。',
    inputSchema: z.strictObject({
      includeDisabled: z.boolean().default(false).describe('可选，是否包含停用规则')
    }),
    allowedIdentities: READ_IDENTITIES,
    /** 读取作品的校验规则；默认返回启用规则，传入 includeDisabled 可读取全部规则。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const rules = await pool.query<{
        /** 名称。 */
        name: string
        /** 描述。 */
        description: string
        /** 执行指令。 */
        instruction: string
        /** 严重程度。 */
        severity: string
        /** 是否启用。 */
        enabled: boolean
      }>(
        `select r.name, r.description, r.instruction, r.severity, r.enabled
         from validation_rule r
         join novel n on n.id = r.novel_id
         where n.external_id = $1 and ($2::boolean or r.enabled = true)
         order by r.id asc`,
        [context.novelId, input.includeDisabled]
      )
      return {
        items: rules.rows.map(rule => ({
          name: rule.name,
          description: rule.description,
          instruction: rule.instruction,
          severity: rule.severity,
          enabled: rule.enabled
        }))
      }
    }
  })

  return actionService
}
