/** 注册小说资料读取动作。 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../database/client.ts'
import {
  chapter,
  chapterVolume,
  node,
  novel,
  volume
} from '../../database/schema.ts'

const READ_IDENTITIES = AGENT_IDENTITIES
const pageSchema = z.number().int().min(1).default(1).describe('页码，从 1 开始，默认 1')
const limitSchema = z.number().int().min(1).max(20, 'limit 范围需为 1–20').default(20).describe('每页数量，1–20，默认 20')
const chapterLimitSchema = z.number().int().min(1).max(50, 'limit 范围需为 1–50').default(20).describe('每页数量，1–50，默认 20')

/** 注册小说 Read Actions。 */
export function registerNovelReadActions() {
  actionService.register({
    name: 'get_novel_overview',
    title: '作品概览',
    description: '读取当前作品概览：标题、状态、题材、简介、章节总数、总卷数，以及最多前 5 卷的卷 ID、卷名称、卷描述和卷内章节数量；用于确认作品背景与卷结构。',
    inputSchema: z.strictObject({}),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品概览：标题、状态、题材、简介、章节总数、总卷数，以及最多前 5 卷的卷 ID、卷名称、卷描述和卷内章节数量；用于确认作品背景与卷结构。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      const [row] = await db.select({
        internalId: novel.id,
        title: novel.title,
        status: novel.status,
        genre: novel.genre,
        premise: novel.summary,
        chapterCount: novel.chapterCount
      }).from(novel)
        .where(eq(novel.externalId, context.novelId))
        .limit(1)
      if (!row) {
        throw new Error('未找到作品')
      }
      const [volumeCountRow] = await db.select({
        total: sql<number>`count(*)::int`.as('total')
      }).from(volume)
        .where(eq(volume.novelId, row.internalId))
      const selectedVolumes = await db.select({
        id: volume.id,
        title: volume.title,
        description: volume.description
      }).from(volume)
        .where(eq(volume.novelId, row.internalId))
        .orderBy(asc(volume.sortOrder), asc(volume.id))
        .limit(5)
      const volumeIds = selectedVolumes.map(volumeItem => volumeItem.id)
      const chapterCounts = volumeIds.length
        ? await db.select({
            volumeId: chapterVolume.volumeId,
            chapterCount: sql<number>`count(*)::int`.as('chapterCount')
          }).from(chapterVolume)
            .where(inArray(chapterVolume.volumeId, volumeIds))
            .groupBy(chapterVolume.volumeId)
        : []
      const chapterCountByVolumeId = new Map(chapterCounts.map(item => [item.volumeId, item.chapterCount]))
      return {
        title: row.title,
        status: row.status,
        genre: row.genre,
        premise: row.premise,
        chapterCount: row.chapterCount,
        volumeCount: volumeCountRow?.total ?? 0,
        volumes: selectedVolumes.map(volumeItem => ({
          id: String(volumeItem.id),
          title: volumeItem.title,
          description: volumeItem.description,
          chapterCount: chapterCountByVolumeId.get(volumeItem.id) ?? 0
        }))
      }
    }
  })

  actionService.register({
    name: 'list_novel_volumes',
    title: '卷列表',
    description: '分页读取当前作品下的卷列表，返回总卷数、页码、每页数量，以及卷 ID、标题、说明和状态；limit 最大为 20。',
    inputSchema: z.strictObject({
      page: pageSchema,
      limit: limitSchema
    }),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 分页读取当前作品下的卷列表，返回总卷数、页码、每页数量，以及卷 ID、标题、说明和状态；limit 最大为 20。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const [row] = await db.select({ internalId: novel.id })
        .from(novel)
        .where(eq(novel.externalId, context.novelId))
        .limit(1)
      if (!row) {
        throw new Error('未找到作品')
      }
      const [totalRow] = await db.select({
        total: sql<number>`count(*)::int`.as('total')
      }).from(volume)
        .where(eq(volume.novelId, row.internalId))
      const offset = (input.page - 1) * input.limit
      const volumes = await db.select({
        id: volume.id,
        title: volume.title,
        description: volume.description,
        status: volume.status
      }).from(volume)
        .where(eq(volume.novelId, row.internalId))
        .orderBy(asc(volume.sortOrder), asc(volume.id))
        .limit(input.limit)
        .offset(offset)
      return {
        total: totalRow?.total ?? 0,
        page: input.page,
        limit: input.limit,
        volumes: volumes.map(volumeItem => ({
          id: String(volumeItem.id),
          title: volumeItem.title,
          description: volumeItem.description,
          status: volumeItem.status
        }))
      }
    }
  })

  actionService.register({
    name: 'list_volume_chapters',
    title: '卷内章节列表',
    description: '分页读取当前作品指定卷内的章节，返回总数、页码、每页数量，以及章节 ID、标题、摘要和状态；limit 最大为 50。',
    inputSchema: z.strictObject({
      volumeId: z.string().min(1).describe('卷 ID；可先用 list_novel_volumes 查询当前作品的卷列表'),
      page: pageSchema,
      limit: chapterLimitSchema
    }),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 分页读取当前作品指定卷内的章节，返回总数、页码、每页数量，以及章节 ID、标题、摘要和状态；limit 最大为 50。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const [volumeRow] = await db.select({ id: volume.id })
        .from(volume)
        .innerJoin(novel, eq(novel.id, volume.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          sql`${volume.id}::text = ${input.volumeId}`
        ))
        .limit(1)
      const volumeId = volumeRow?.id
      if (!volumeId) {
        throw new Error('未找到卷')
      }
      const [totalRow] = await db.select({
        total: sql<number>`count(*)::int`.as('total')
      }).from(chapterVolume)
        .where(eq(chapterVolume.volumeId, volumeId))
      const offset = (input.page - 1) * input.limit
      const chapters = await db.select({
        id: chapter.id,
        title: chapter.title,
        summary: chapter.summary,
        status: chapter.status
      }).from(chapterVolume)
        .innerJoin(chapter, eq(chapter.id, chapterVolume.chapterId))
        .where(eq(chapterVolume.volumeId, volumeId))
        .orderBy(asc(chapterVolume.sortOrder), asc(chapter.id))
        .limit(input.limit)
        .offset(offset)
      return {
        total: totalRow?.total ?? 0,
        page: input.page,
        limit: input.limit,
        items: chapters.map(chapterRow => ({
          id: String(chapterRow.id),
          title: chapterRow.title,
          summary: chapterRow.summary,
          status: chapterRow.status
        }))
      }
    }
  })

  actionService.register({
    name: 'get_chapter_detail',
    title: '章节详情',
    description: '读取当前作品内单个章节的完整信息，包括标题、所属卷、状态、摘要与正文。',
    inputSchema: z.strictObject({
      chapterId: z.string().min(1).describe('章节 ID；可通过卷内章节列表或语义检索获取')
    }),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品内单个章节的完整信息，包括标题、所属卷、状态、摘要与正文。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const detail = await getChapterDetail(input.chapterId)
      if (!detail || detail.novelId !== context.novelId) {
        throw new Error('未找到章节')
      }
      return {
        id: detail.id,
        title: detail.title,
        volumeId: detail.volumeId,
        volumeTitle: detail.volumeTitle,
        status: detail.status,
        summary: detail.summary,
        content: detail.content
      }
    }
  })

  actionService.register({
    name: 'get_chapter_relations',
    title: '章节前文与关联节点',
    description: '读取当前作品内指定章节的前文章节摘要和关联节点（含关联关系与说明），用于延续前文与保持设定一致。',
    inputSchema: z.strictObject({
      chapterId: z.string().min(1).describe('章节 ID；可通过卷内章节列表或语义检索获取')
    }),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品内指定章节的前文章节摘要和关联节点（含关联关系与说明），用于延续前文与保持设定一致。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const [chapterRow] = await db.select({
        id: chapter.id,
        novelId: chapter.novelId
      })
        .from(chapter)
        .innerJoin(novel, eq(novel.id, chapter.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          sql`${chapter.id}::text = ${input.chapterId}`
        ))
        .limit(1)
      if (!chapterRow) {
        throw new Error('未找到章节')
      }
      const relations = await getChapterRelations(input.chapterId)
      if (!relations) {
        throw new Error('未找到章节')
      }
      const previousIds = relations.previousChapterIds
      const previousChapters = previousIds.length
        ? await db.select({
            id: chapter.id,
            title: chapter.title,
            summary: chapter.summary
          }).from(chapter)
            .where(and(
              inArray(sql`${chapter.id}::text`, previousIds),
              eq(chapter.novelId, chapterRow.novelId)
            ))
        : []
      const nodeIds = relations.nodeRelations.map(item => item.nodeId)
      const nodes = nodeIds.length
        ? await db.select({
            id: node.id,
            name: node.name,
            description: node.description
          }).from(node)
            .where(and(
              inArray(sql`${node.id}::text`, nodeIds),
              eq(node.novelId, chapterRow.novelId)
            ))
        : []
      const nodesById = new Map(nodes.map(nodeItem => [String(nodeItem.id), nodeItem]))
      const previousChaptersById = new Map(previousChapters.map(item => [String(item.id), item]))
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
            const nodeItem = nodesById.get(String(relation.nodeId))
            return nodeItem
              ? {
                  id: String(nodeItem.id),
                  title: nodeItem.name,
                  description: nodeItem.description,
                  relation: relation.relation,
                  note: relation.note
                }
              : null
          })
          .filter((item): item is {
            id: string
            title: string
            description: string | null
            relation: string
            note: string
          } => Boolean(item))
      }
    }
  })

  actionService.register({
    name: 'get_novel_node',
    title: '节点详情',
    description: '读取当前作品内单个世界观节点的名称、类型、层级、说明与字段数据。',
    inputSchema: z.strictObject({
      nodeId: z.string().min(1).describe('节点 ID；可通过语义检索或章节关联资料获取')
    }),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品内单个世界观节点的名称、类型、层级、说明与字段数据。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const node = await getNode(input.nodeId)
      if (!node || node.novelId !== context.novelId) {
        throw new Error('未找到节点')
      }
      return {
        id: node.id,
        nodeTypeId: node.nodeTypeId,
        levelId: node.levelId,
        name: node.name,
        description: node.description,
        data: node.data
      }
    }
  })

  actionService.register({
    name: 'list_novel_validation_rules',
    title: '校验规则',
    description: '读取当前作品的校验规则（含规则 ID、名称、说明、指令、严重度与启用状态）；默认返回启用规则，传入 includeDisabled 可读取全部规则。',
    inputSchema: z.strictObject({
      includeDisabled: z.boolean().default(false).describe('可选，是否包含停用规则')
    }),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品的校验规则（含规则 ID、名称、说明、指令、严重度与启用状态）；默认返回启用规则，传入 includeDisabled 可读取全部规则。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const rules = await listValidationRules(context.novelId)
      return {
        items: rules
          .filter(rule => input.includeDisabled || rule.enabled)
          .map(rule => ({
            id: rule.id,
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
