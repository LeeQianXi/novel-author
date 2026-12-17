/** 持久化小说、分卷、章节和设定数据。 */
import { randomUUID } from 'node:crypto'
import { createError } from 'h3'
import type { PoolClient } from 'pg'
import type {
  CanonNode,
  Chapter,
  ChapterNodeRelation,
  OrderPosition,
  ChapterPage,
  ChapterPreviousCandidate,
  ChapterRelations,
  ChapterStats,
  ChapterSummary,
  Level,
  NodeType,
  NodeTypeField,
  Project,
  ValidationRule,
  Volume
} from '~/types/studio.ts'
import { COVER_KEYS } from '~/types/enums.ts'
import { nextSortOrder, SORT_ORDER_STEP } from '~/utils/sortOrder.ts'
import { countWords } from '~/utils/studio.ts'
import { pool } from '../../database/client.ts'
import { createDefaultRoleBindings } from './roleBindingRepository.ts'

/** 小说 Row的数据结构。 */
interface NovelRow {
  /** ID。 */
  id: number
  /** 对外ID。 */
  externalId: string
  /** 标题。 */
  title: string
  /** 封面。 */
  cover: string
  /** 摘要。 */
  summary: string | null
  /** 题材。 */
  genre: string | null
  /** 状态。 */
  status: string
  /** target字数。 */
  targetWords: number
  /** 字数。 */
  wordCount: number
  /** 章节数。 */
  chapterCount: number
  /** 更新时间时间。 */
  updatedAt: Date | string
}

/** 分卷 Row的数据结构。 */
interface VolumeRow {
  /** ID。 */
  id: number
  /** 小说ID。 */
  novelId: number
  /** 标题。 */
  title: string
  /** 描述。 */
  description: string | null
  /** 状态。 */
  status: string
  /** 排序值。 */
  sortOrder: number
}

/** 章节 基础 Row的数据结构。 */
interface ChapterBaseRow {
  /** ID。 */
  id: number
  /** 项目ID。 */
  projectId: string
  /** 分卷。 */
  volume: string
  /** 标题。 */
  title: string
  /** 状态。 */
  status: string
  /** 字数。 */
  wordCount: number
  /** 更新时间时间。 */
  updatedAt: Date | string
  /** 摘要。 */
  summary: string
  /** 排序值。 */
  sortOrder: number
}

/** 章节 Row的数据结构。 */
interface ChapterRow extends ChapterBaseRow {
  /** 正文。 */
  content: string
}

/** 层级 Row的数据结构。 */
interface LevelRow {
  /** ID。 */
  id: number
  /** 项目ID。 */
  projectId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 层级。 */
  level: number
}

/** 节点 类型 Row的数据结构。 */
interface NodeTypeRow {
  /** ID。 */
  id: number
  /** 项目ID。 */
  projectId: string
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 图标。 */
  icon: string | null
  /** 颜色。 */
  color: string | null
  /** 字段列表。 */
  fields: NodeTypeField[]
  /** 排序值。 */
  sortOrder: number
  /** 元数据。 */
  meta: Record<string, unknown>
}

/** 节点 Row的数据结构。 */
interface NodeRow {
  /** ID。 */
  id: number
  /** 项目ID。 */
  projectId: string
  /** 节点类型ID。 */
  nodeTypeId: number
  /** 层级ID。 */
  levelId: number
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 数据。 */
  data: Record<string, unknown>
  /** 元数据。 */
  meta: Record<string, unknown>
}

/** 校验 规则 Row的数据结构。 */
interface ValidationRuleRow {
  /** ID。 */
  id: number
  /** 项目ID。 */
  projectId: string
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
  /** 更新时间时间。 */
  updatedAt: Date | string
}

/** 项目 分卷 输入的数据结构。 */
export interface ProjectVolumeInput {
  /** ID。 */
  id: string
  /** 标题。 */
  title: string
  /** 描述。 */
  description?: string | null
  /** 状态。 */
  status: Volume['status']
}

/** 项目 Update 输入的数据结构。 */
export interface ProjectUpdateInput {
  /** 标题。 */
  title?: string
  /** 题材。 */
  genre?: Project['genre']
  /** 前情提要。 */
  premise?: string
  /** 状态。 */
  status?: Project['status']
  /** 封面。 */
  cover?: Project['cover']
  /** target字数。 */
  targetWords?: number
  /** 分卷列表。 */
  volumes?: ProjectVolumeInput[]
}

/** 层级 输入的数据结构。 */
export interface LevelInput {
  /** 项目ID。 */
  projectId: string
  /** 名称。 */
  name: string
  /** 层级。 */
  level: number
  /** 描述。 */
  description?: string | null
}

/** 节点 类型 Create 输入的数据结构。 */
export interface NodeTypeCreateInput {
  /** 项目ID。 */
  projectId: string
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description?: string | null
  /** 图标。 */
  icon?: NodeType['icon']
  /** 颜色。 */
  color: NodeType['color']
  /** 字段列表。 */
  fields?: NodeTypeField[]
  /** 排序值。 */
  sortOrder?: number
}

/** 节点 类型 Update 输入的数据结构。 */
export interface NodeTypeUpdateInput {
  /** 类型。 */
  type?: string
  /** 名称。 */
  name?: string
  /** 描述。 */
  description?: string | null
  /** 图标。 */
  icon?: NodeType['icon']
  /** 颜色。 */
  color?: NodeType['color']
  /** 字段列表。 */
  fields?: NodeTypeField[]
  /** 排序值。 */
  sortOrder?: number
  /** 元数据。 */
  meta?: Record<string, unknown>
}

/** 节点 Create 输入的数据结构。 */
export interface NodeCreateInput {
  /** 项目ID。 */
  projectId: string
  /** 节点类型ID。 */
  nodeTypeId: string
  /** 层级ID。 */
  levelId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description?: string | null
  /** 数据。 */
  data?: Record<string, unknown>
  /** 元数据。 */
  meta?: Record<string, unknown>
}

/** 节点 Update 输入的数据结构。 */
export interface NodeUpdateInput {
  /** 节点类型ID。 */
  nodeTypeId?: string
  /** 层级ID。 */
  levelId?: string
  /** 名称。 */
  name?: string
  /** 描述。 */
  description?: string | null
  /** 数据。 */
  data?: Record<string, unknown>
  /** 元数据。 */
  meta?: Record<string, unknown>
}

/** 校验 规则 Create 输入的数据结构。 */
export interface ValidationRuleCreateInput {
  /** 名称。 */
  name: string
  /** 描述。 */
  description?: string
  /** 执行指令。 */
  instruction: string
  /** 严重程度。 */
  severity: ValidationRule['severity']
  /** 是否启用。 */
  enabled?: boolean
}

/** 校验 规则 Update 输入的数据结构。 */
export interface ValidationRuleUpdateInput {
  /** 名称。 */
  name?: string
  /** 描述。 */
  description?: string
  /** 执行指令。 */
  instruction?: string
  /** 严重程度。 */
  severity?: ValidationRule['severity']
  /** 是否启用。 */
  enabled?: boolean
}

/** 章节 关系集合 更新内容的数据结构。 */
export interface ChapterRelationsPatch {
  /** 节点关联关系。 */
  nodeRelations?: ChapterNodeRelation[]
  /** 前文章节ID 列表。 */
  previousChapterIds?: string[]
  /** 规则关联关系。 */
  ruleRelations?: Array<{
    /** 规则ID。 */
    ruleId: string
    /** 是否启用。 */
    enabled?: boolean
  }>
}

const NOVEL_SELECT = `
  select n.id, n.external_id as "externalId", n.title, n.cover, n.summary,
    n.genre, n.status, n.target_words as "targetWords",
    n.word_count as "wordCount", n.chapter_count as "chapterCount",
    n.updated_at as "updatedAt"
  from novel n
`

const VOLUME_SELECT = `
  select v.id, v.novel_id as "novelId", v.title, v.description, v.status,
    v.sort_order as "sortOrder"
  from volume v
`

const CHAPTER_COLUMNS = `
  c.id, n.external_id as "projectId", v.title as volume, c.title, c.status,
  c.word_count as "wordCount", c.updated_at as "updatedAt", c.summary,
  cv.sort_order as "sortOrder"
`

const CHAPTER_JOINS = `
  from chapter c
  join novel n on n.id = c.novel_id
  join chapter_volume cv on cv.chapter_id = c.id and cv.novel_id = c.novel_id
  join volume v on v.id = cv.volume_id and v.novel_id = c.novel_id
`

const CHAPTER_BASE_SELECT = `select ${CHAPTER_COLUMNS} ${CHAPTER_JOINS}`
const CHAPTER_DETAIL_SELECT = `select ${CHAPTER_COLUMNS}, c.content ${CHAPTER_JOINS}`

const CHAPTER_ORDER = `order by v.sort_order asc, v.id asc, cv.sort_order asc, c.id asc`

const NODE_SELECT = `
  select nd.id, n.external_id as "projectId", nd.node_type_id as "nodeTypeId",
    nd.level_id as "levelId", nd.name, nd.description, nd.data, nd.meta
  from node nd
  join novel n on n.id = nd.novel_id
`

const NODE_TYPE_SELECT = `
  select nt.id, n.external_id as "projectId", nt.type, nt.name, nt.description,
    nt.icon, nt.color, nt.fields, nt.sort_order as "sortOrder", nt.meta
  from node_type nt
  join novel n on n.id = nt.novel_id
`

const LEVEL_SELECT = `
  select l.id, n.external_id as "projectId", l.name, l.description, l.level
  from level l
  join novel n on n.id = l.novel_id
`

const RULE_SELECT = `
  select r.id, n.external_id as "projectId", r.name, r.description, r.instruction,
    r.severity, r.enabled, r.updated_at as "updatedAt"
  from validation_rule r
  join novel n on n.id = r.novel_id
`

const DEFAULT_NODE_TYPES: Array<{
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 图标。 */
  icon: NodeType['icon']
  /** 颜色。 */
  color: NodeType['color']
  /** 字段列表。 */
  fields: NodeTypeField[]
}> = [
  {
    type: 'character',
    name: '人物',
    description: '故事中的人物及其当前状态。',
    icon: 'i-lucide-user-round',
    color: 'info',
    fields: [
      { key: 'appearance', label: '外貌', type: 'text', required: false },
      { key: 'personality', label: '性格', type: 'text', required: false },
      { key: 'goal', label: '目标', type: 'text', required: false },
      { key: 'alive', label: '存活', type: 'boolean', required: false, default: true },
      { key: 'location', label: '当前位置', type: 'string', required: false }
    ]
  },
  {
    type: 'worldview',
    name: '世界观',
    description: '世界规则、限制与主题。',
    icon: 'i-lucide-globe-2',
    color: 'primary',
    fields: [
      { key: 'rule', label: '规则 / 设定', type: 'text', required: true },
      { key: 'scope', label: '适用范围', type: 'string', required: false },
      { key: 'exception', label: '例外', type: 'text', required: false }
    ]
  },
  {
    type: 'scene',
    name: '场景',
    description: '一个可被写进章节的具体场景。',
    icon: 'i-lucide-layers',
    color: 'info',
    fields: [
      { key: 'time', label: '时间', type: 'string', required: false },
      { key: 'place', label: '地点', type: 'string', required: false },
      { key: 'goal', label: '场景目标', type: 'text', required: false }
    ]
  },
  {
    type: 'event',
    name: '事件',
    description: '在故事中发生过的事件。',
    icon: 'i-lucide-zap',
    color: 'warning',
    fields: [
      { key: 'time', label: '时间', type: 'string', required: false },
      { key: 'place', label: '地点', type: 'string', required: false },
      { key: 'result', label: '结果', type: 'text', required: false }
    ]
  }
]

const DEFAULT_LEVELS = [
  { name: '细节层', description: null as string | null, level: 0 },
  { name: '主要层', description: null as string | null, level: 1 }
]

/** 解析db ID。
 * @param value - 值
 */
function parseDbId(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 2147483647) {
    return null
  }
  return parsed
}

/** 格式化relative 时间。
 * @param value - 值
 */
function formatRelativeTime(value: Date | string | null): string {
  if (!value) {
    return '刚刚'
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  const elapsed = Date.now() - date.getTime()
  if (elapsed < 60_000) {
    return '刚刚'
  }
  if (elapsed < 3_600_000) {
    return `${Math.max(1, Math.round(elapsed / 60_000))} 分钟前`
  }
  if (elapsed < 86_400_000) {
    return `${Math.max(1, Math.round(elapsed / 3_600_000))} 小时前`
  }
  return `${Math.max(1, Math.round(elapsed / 86_400_000))} 天前`
}

/** 判断是否为unique Violation。
 * @param error - 错误信息
 */
function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as { code?: string }).code === '23505'
}

/** 处理lock Groups。
 * @param client - client
 * @param keys - 键列表
 */
async function lockGroups(client: PoolClient, keys: string[]): Promise<void> {
  const unique = [...new Set(keys)].sort()
  for (const key of unique) {
    await client.query('select pg_advisory_xact_lock(hashtext($1)::bigint)', [key])
  }
}

/** 转换为分卷。
 * @param row - 数据库记录
 */
function toVolume(row: VolumeRow): Volume {
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    status: row.status as Volume['status'],
    sortOrder: row.sortOrder
  }
}

/** 转换为项目。
 * @param row - 数据库记录
 * @param volumes - 分卷列表
 */
function toProject(row: NovelRow, volumes: Volume[]): Project {
  return {
    id: row.externalId,
    title: row.title,
    genre: row.genre as Project['genre'],
    premise: row.summary ?? '',
    status: row.status as Project['status'],
    cover: row.cover as Project['cover'],
    targetWords: row.targetWords,
    wordCount: row.wordCount,
    chapterCount: row.chapterCount,
    updatedAt: formatRelativeTime(row.updatedAt),
    volumes: [...volumes].sort((a, b) => a.sortOrder - b.sortOrder)
  }
}

/** 转换为章节 摘要。
 * @param row - 数据库记录
 */
function toChapterSummary(row: ChapterBaseRow): ChapterSummary {
  return {
    id: String(row.id),
    projectId: row.projectId,
    volume: row.volume,
    title: row.title,
    status: row.status as Chapter['status'],
    words: row.wordCount,
    updatedAt: formatRelativeTime(row.updatedAt),
    summary: row.summary,
    sortOrder: row.sortOrder
  }
}

/** 转换为章节。
 * @param row - 数据库记录
 */
function toChapter(row: ChapterRow): Chapter {
  return {
    ...toChapterSummary(row),
    content: row.content
  }
}

/** 转换为层级。
 * @param row - 数据库记录
 */
function toLevel(row: LevelRow): Level {
  return {
    id: String(row.id),
    projectId: row.projectId,
    name: row.name,
    description: row.description,
    level: row.level
  }
}

/** 转换为节点类型。
 * @param row - 数据库记录
 */
function toNodeType(row: NodeTypeRow): NodeType {
  return {
    id: String(row.id),
    projectId: row.projectId,
    type: row.type,
    name: row.name,
    description: row.description,
    icon: (row.icon ?? 'i-lucide-shapes') as NodeType['icon'],
    color: (row.color ?? 'primary') as NodeType['color'],
    fields: Array.isArray(row.fields) ? row.fields : [],
    sortOrder: row.sortOrder,
    meta: row.meta ?? {}
  }
}

/** 转换为节点。
 * @param row - 数据库记录
 */
function toNode(row: NodeRow): CanonNode {
  return {
    id: String(row.id),
    projectId: row.projectId,
    nodeTypeId: String(row.nodeTypeId),
    levelId: String(row.levelId),
    name: row.name,
    description: row.description,
    data: row.data ?? {},
    meta: row.meta ?? {}
  }
}

/** 转换为校验 规则。
 * @param row - 数据库记录
 */
function toValidationRule(row: ValidationRuleRow): ValidationRule {
  return {
    id: String(row.id),
    projectId: row.projectId,
    name: row.name,
    description: row.description,
    instruction: row.instruction,
    severity: row.severity as ValidationRule['severity'],
    enabled: row.enabled,
    updatedAt: formatRelativeTime(row.updatedAt)
  }
}

/** 处理分卷列表 For 小说列表。
 * @param novelIds - 小说 ID 列表
 */
async function volumesForNovels(novelIds: number[]): Promise<Map<number, Volume[]>> {
  const map = new Map<number, Volume[]>()
  if (!novelIds.length) {
    return map
  }
  const result = await pool.query<VolumeRow>(
    `${VOLUME_SELECT} where v.novel_id = any($1::int[]) order by v.novel_id, v.sort_order asc, v.id asc`,
    [novelIds]
  )
  for (const row of result.rows) {
    const list = map.get(row.novelId) ?? []
    list.push(toVolume(row))
    map.set(row.novelId, list)
  }
  return map
}

/** 列出项目列表。 */
export async function listProjects(): Promise<Project[]> {
  const result = await pool.query<NovelRow>(`${NOVEL_SELECT} order by n.created_at desc, n.id asc`)
  const volumes = await volumesForNovels(result.rows.map(row => row.id))
  return result.rows.map(row => toProject(row, volumes.get(row.id) ?? []))
}

/** 获取项目。
 * @param projectId - 项目 ID
 */
export async function getProject(projectId: string): Promise<Project | null> {
  const result = await pool.query<NovelRow>(`${NOVEL_SELECT} where n.external_id = $1 limit 1`, [projectId])
  const row = result.rows[0]
  if (!row) {
    return null
  }
  const volumeResult = await pool.query<VolumeRow>(
    `${VOLUME_SELECT} where v.novel_id = $1 order by v.sort_order asc, v.id asc`,
    [row.id]
  )
  return toProject(row, volumeResult.rows.map(toVolume))
}

/** 处理项目 Exists。
 * @param projectId - 项目 ID
 */
export async function projectExists(projectId: string): Promise<boolean> {
  const result = await pool.query('select 1 from novel where external_id = $1 limit 1', [projectId])
  return Boolean(result.rows[0])
}

/** 获取节点 统计。 */
export async function getNodeStats(): Promise<{ nodeCount: number, nodeNovelCount: number }> {
  const result = await pool.query<{ nodeCount: number, nodeNovelCount: number }>(
    `select count(*)::int as "nodeCount", count(distinct novel_id)::int as "nodeNovelCount" from node`
  )
  const row = result.rows[0]
  return {
    nodeCount: row?.nodeCount ?? 0,
    nodeNovelCount: row?.nodeNovelCount ?? 0
  }
}

/** 创建项目。
 * @param input - 输入
 */
export async function createProject(input: {
  /** 标题。 */
  title: string
  /** 题材。 */
  genre: Project['genre']
  /** 前情提要。 */
  premise: string
  /** target字数。 */
  targetWords: number
}): Promise<Project> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const countResult = await client.query<{ count: number }>('select count(*)::int as count from novel')
    const cover = COVER_KEYS[(countResult.rows[0]?.count ?? 0) % COVER_KEYS.length] ?? 'amber'
    const baseExternalId = `p-${Date.now()}`
    let externalId = baseExternalId
    let suffix = 1
    while (true) {
      const existing = await client.query('select 1 from novel where external_id = $1', [externalId])
      if (!existing.rows[0]) {
        break
      }
      externalId = `${baseExternalId}-${suffix}`
      suffix += 1
    }

    const inserted = await client.query<{ id: number }>(
      `insert into novel
         (external_id, title, cover, summary, genre, status, target_words, word_count, chapter_count)
       values ($1, $2, $3, $4, $5, 'draft', $6, 0, 0)
       returning id`,
      [
        externalId,
        input.title.trim(),
        cover,
        input.premise.trim(),
        input.genre,
        Math.max(0, Math.trunc(input.targetWords))
      ]
    )
    const novelId = inserted.rows[0]!.id

    await client.query(
      `insert into volume (novel_id, title, description, status, sort_order)
       values ($1, '未命名', null, 'planned', $2)`,
      [novelId, SORT_ORDER_STEP]
    )

    let nodeTypeSortOrder = SORT_ORDER_STEP
    for (const seed of DEFAULT_NODE_TYPES) {
      await client.query(
        `insert into node_type
           (novel_id, type, name, description, icon, color, fields, sort_order, meta)
         values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, '{}'::jsonb)`,
        [
          novelId,
          seed.type,
          seed.name,
          seed.description,
          seed.icon,
          seed.color,
          JSON.stringify(seed.fields),
          nodeTypeSortOrder
        ]
      )
      nodeTypeSortOrder += SORT_ORDER_STEP
    }

    for (const level of DEFAULT_LEVELS) {
      await client.query(
        `insert into level (novel_id, name, description, level)
         values ($1, $2, $3, $4)`,
        [novelId, level.name, level.description, level.level]
      )
    }

    await createDefaultRoleBindings(client, novelId, externalId)
    await client.query('commit')

    const project = await getProject(externalId)
    if (!project) {
      throw new Error('小说创建失败')
    }
    return project
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 同步项目 分卷列表。
 * @param client - client
 * @param novelId - 小说 ID
 * @param volumes - 分卷列表
 */
async function syncProjectVolumes(
  client: PoolClient,
  novelId: number,
  volumes: ProjectVolumeInput[]
): Promise<void> {
  const currentResult = await client.query<VolumeRow>(
    `${VOLUME_SELECT} where v.novel_id = $1 order by v.sort_order asc, v.id asc`,
    [novelId]
  )
  const current = currentResult.rows
  const currentById = new Map(current.map(row => [String(row.id), row]))
  const inputIds = new Set<string>()
  const inputTitles = new Set<string>()

  for (const volume of volumes) {
    if (inputIds.has(volume.id)) {
      throw createError({ statusCode: 400, statusMessage: '卷 id 重复' })
    }
    if (inputTitles.has(volume.title)) {
      throw createError({ statusCode: 409, statusMessage: `卷名称「${volume.title}」已存在` })
    }
    inputIds.add(volume.id)
    inputTitles.add(volume.title)
  }

  for (const row of current) {
    if (inputIds.has(String(row.id))) {
      continue
    }
    const hasChapters = await client.query(
      'select 1 from chapter_volume where volume_id = $1 limit 1',
      [row.id]
    )
    if (hasChapters.rows[0]) {
      throw createError({ statusCode: 409, statusMessage: `卷「${row.title}」仍有章节，无法删除` })
    }
  }

  const idsToDelete = current
    .filter(row => !inputIds.has(String(row.id)))
    .map(row => row.id)
  if (idsToDelete.length) {
    await client.query(
      'delete from volume where novel_id = $1 and id = any($2::int[])',
      [novelId, idsToDelete]
    )
  }

  for (const volume of volumes) {
    const existing = currentById.get(volume.id)
    if (existing && existing.title !== volume.title) {
      const temporaryTitle = `__renaming_${existing.id}_${randomUUID().slice(0, 8)}`
      await client.query(
        'update volume set title = $1 where id = $2 and novel_id = $3',
        [temporaryTitle, existing.id, novelId]
      )
    }
  }

  const nextOrder = nextSortOrder(current.map(row => ({ sortOrder: row.sortOrder })))
  let insertionOrder = nextOrder
  for (const volume of volumes) {
    const description = typeof volume.description === 'string' ? volume.description.trim() || null : null
    const existing = currentById.get(volume.id)
    if (existing) {
      await client.query(
        `update volume
         set title = $1, description = $2, status = $3, updated_at = now()
         where id = $4 and novel_id = $5`,
        [volume.title, description, volume.status, existing.id, novelId]
      )
      continue
    }
    await client.query(
      `insert into volume (novel_id, title, description, status, sort_order)
       values ($1, $2, $3, $4, $5)`,
      [novelId, volume.title, description, volume.status, insertionOrder]
    )
    insertionOrder += SORT_ORDER_STEP
  }
}

/** 更新项目。
 * @param projectId - 项目 ID
 * @param input - 输入
 */
export async function updateProject(
  projectId: string,
  input: ProjectUpdateInput
): Promise<Project | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ id: number }>(
      'select id from novel where external_id = $1',
      [projectId]
    )
    const novelId = found.rows[0]?.id
    if (novelId === undefined) {
      await client.query('rollback')
      return null
    }
    await lockGroups(client, [`volume:${novelId}`])
    const locked = await client.query('select id from novel where id = $1 for update', [novelId])
    if (!locked.rows[0]) {
      await client.query('rollback')
      return null
    }

    if (input.volumes !== undefined) {
      await syncProjectVolumes(client, novelId, input.volumes)
    }

    const sets = ['updated_at = now()']
    const params: unknown[] = []
    /** 添加param。 */
    const addParam = (value: unknown) => {
      params.push(value)
      return `$${params.length}`
    }
    if (input.title !== undefined) {
      sets.push(`title = ${addParam(input.title.trim())}`)
    }
    if (input.genre !== undefined) {
      sets.push(`genre = ${addParam(input.genre)}`)
    }
    if (input.premise !== undefined) {
      sets.push(`summary = ${addParam(input.premise.trim())}`)
    }
    if (input.status !== undefined) {
      sets.push(`status = ${addParam(input.status)}`)
    }
    if (input.cover !== undefined) {
      sets.push(`cover = ${addParam(input.cover)}`)
    }
    if (input.targetWords !== undefined) {
      sets.push(`target_words = ${addParam(Math.max(0, Math.trunc(input.targetWords)))}`)
    }
    const idParam = addParam(novelId)
    await client.query(`update novel set ${sets.join(', ')} where id = ${idParam}`, params)
    await client.query('commit')
    return getProject(projectId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 处理reorder 分卷 Group。
 * @param client - client
 * @param novelId - 小说 ID
 * @param orderedIds - ordered ID 列表
 */
async function reorderVolumeGroup(
  client: PoolClient,
  novelId: number,
  orderedIds: number[]
): Promise<void> {
  if (!orderedIds.length) {
    return
  }
  const currentResult = await client.query<{ max: number }>(
    'select coalesce(max(sort_order), 0)::int as max from volume where novel_id = $1',
    [novelId]
  )
  const maxCurrent = currentResult.rows[0]?.max ?? 0
  const finalOrders = orderedIds.map((_, index) => (index + 1) * SORT_ORDER_STEP)
  const maxFinal = finalOrders[finalOrders.length - 1] ?? 0
  const base = Math.max(maxCurrent, maxFinal) + SORT_ORDER_STEP
  const temporaryOrders = orderedIds.map((_, index) => base + (index + 1) * SORT_ORDER_STEP)
  await client.query(
    `update volume v
     set sort_order = u.sort_order
     from unnest($1::int[], $2::int[]) as u(volume_id, sort_order)
     where v.novel_id = $3 and v.id = u.volume_id`,
    [orderedIds, temporaryOrders, novelId]
  )
  await client.query(
    `update volume v
     set sort_order = u.sort_order, updated_at = now()
     from unnest($1::int[], $2::int[]) as u(volume_id, sort_order)
     where v.novel_id = $3 and v.id = u.volume_id`,
    [orderedIds, finalOrders, novelId]
  )
}

/** 移动分卷 顺序。
 * @param volumeId - 分卷 ID
 * @param targetVolumeId - target 分卷 ID
 * @param position - 位置
 */
export async function moveVolumeOrder(
  volumeId: string,
  targetVolumeId: string,
  position: OrderPosition
): Promise<boolean> {
  const sourceId = parseDbId(volumeId)
  const targetId = parseDbId(targetVolumeId)
  if (sourceId === null || targetId === null || sourceId === targetId) {
    return false
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const rows = await client.query<{ id: number, novelId: number }>(
      `select id, novel_id as "novelId" from volume where id = any($1::int[])`,
      [[sourceId, targetId]]
    )
    const source = rows.rows.find(row => row.id === sourceId)
    const target = rows.rows.find(row => row.id === targetId)
    if (!source || !target || source.novelId !== target.novelId) {
      await client.query('rollback')
      return false
    }
    const novelId = source.novelId
    await lockGroups(client, [`volume:${novelId}`])
    const allVolumes = await client.query<{ id: number }>(
      'select id from volume where novel_id = $1 order by sort_order asc, id asc',
      [novelId]
    )
    const siblings = allVolumes.rows.map(row => row.id).filter(id => id !== sourceId)
    const targetIndex = siblings.indexOf(targetId)
    if (targetIndex < 0) {
      await client.query('rollback')
      return false
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    const orderedIds = [
      ...siblings.slice(0, insertIndex),
      sourceId,
      ...siblings.slice(insertIndex)
    ]
    await reorderVolumeGroup(client, novelId, orderedIds)
    await client.query('update novel set updated_at = now() where id = $1', [novelId])
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 迁移分卷 章节列表。
 * @param fromVolumeId - from 分卷 ID
 * @param toVolumeId - to 分卷 ID
 */
export async function migrateVolumeChapters(fromVolumeId: string, toVolumeId: string): Promise<number> {
  const fromId = parseDbId(fromVolumeId)
  const toId = parseDbId(toVolumeId)
  if (fromId !== null && toId !== null && fromId === toId) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不能与当前卷相同' })
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const sourceResult = fromId === null
      ? null
      : await client.query<{ id: number, novelId: number }>(
          'select id, novel_id as "novelId" from volume where id = $1',
          [fromId]
        )
    const source = sourceResult?.rows[0]
    if (!source) {
      await client.query('rollback')
      throw createError({ statusCode: 404, statusMessage: '卷不存在' })
    }
    const targetResult = toId === null
      ? null
      : await client.query<{ id: number, novelId: number }>(
          'select id, novel_id as "novelId" from volume where id = $1',
          [toId]
        )
    const target = targetResult?.rows[0]
    if (!target || target.novelId !== source.novelId) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '目标卷不存在或不属于同一部小说' })
    }

    await lockGroups(client, [`chapter_volume:${source.id}`, `chapter_volume:${target.id}`])
    const sourceChapters = await client.query<{ chapterId: number }>(
      `select chapter_id as "chapterId"
       from chapter_volume
       where volume_id = $1
       order by sort_order asc, chapter_id asc`,
      [source.id]
    )
    if (!sourceChapters.rows.length) {
      await client.query('commit')
      return 0
    }
    const targetMax = await client.query<{ max: number }>(
      'select coalesce(max(sort_order), 0)::int as max from chapter_volume where volume_id = $1',
      [target.id]
    )
    let nextOrder = (targetMax.rows[0]?.max ?? 0) + SORT_ORDER_STEP
    for (const row of sourceChapters.rows) {
      await client.query(
        `update chapter_volume
         set volume_id = $1, sort_order = $2
         where chapter_id = $3 and volume_id = $4`,
        [target.id, nextOrder, row.chapterId, source.id]
      )
      nextOrder += SORT_ORDER_STEP
    }
    await client.query('commit')
    return sourceChapters.rows.length
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 列出层级列表。
 * @param projectId - 项目 ID
 */
export async function listLevels(projectId: string): Promise<Level[]> {
  const result = await pool.query<LevelRow>(
    `${LEVEL_SELECT} where n.external_id = $1 order by l.level asc, l.id asc`,
    [projectId]
  )
  return result.rows.map(toLevel)
}

/** 获取层级。
 * @param levelId - 层级 ID
 */
export async function getLevel(levelId: string): Promise<Level | null> {
  const id = parseDbId(levelId)
  if (id === null) {
    return null
  }
  const result = await pool.query<LevelRow>(
    `${LEVEL_SELECT} where l.id = $1 limit 1`,
    [id]
  )
  const row = result.rows[0]
  return row ? toLevel(row) : null
}

/** 创建层级。
 * @param input - 输入
 */
export async function createLevel(input: LevelInput): Promise<Level> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novelResult = await client.query<{ id: number }>(
      'select id from novel where external_id = $1',
      [input.projectId]
    )
    const novel = novelResult.rows[0]
    if (!novel) {
      await client.query('rollback')
      throw createError({ statusCode: 404, statusMessage: '小说不存在' })
    }
    await lockGroups(client, [`level:${novel.id}`])
    const existing = await client.query(
      'select 1 from level where novel_id = $1 and level = $2 limit 1',
      [novel.id, input.level]
    )
    if (existing.rows[0]) {
      await client.query('rollback')
      throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
    }
    const inserted = await client.query<{
      /** ID。 */
      id: number
      /** 名称。 */
      name: string
      /** 描述。 */
      description: string | null
      /** 层级。 */
      level: number
    }>(
      `insert into level (novel_id, name, description, level)
       values ($1, $2, $3, $4)
       returning id, name, description, level`,
      [novel.id, input.name.trim(), input.description?.trim() || null, input.level]
    )
    const row = inserted.rows[0]!
    await client.query('commit')
    return {
      id: String(row.id),
      projectId: input.projectId,
      name: row.name,
      description: row.description,
      level: row.level
    }
  } catch (error) {
    await client.query('rollback').catch(() => {})
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
    }
    throw error
  } finally {
    client.release()
  }
}

/** 更新层级。
 * @param levelId - 层级 ID
 * @param patch - 更新内容
 */
export async function updateLevel(
  levelId: string,
  patch: Partial<Pick<Level, 'name' | 'description' | 'level'>>
): Promise<Level | null> {
  const id = parseDbId(levelId)
  if (id === null) {
    return null
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ id: number, novelId: number }>(
      'select id, novel_id as "novelId" from level where id = $1',
      [id]
    )
    if (!found.rows[0]) {
      await client.query('rollback')
      return null
    }
    const novelId = found.rows[0].novelId
    await lockGroups(client, [`level:${novelId}`])
    const currentResult = await client.query<LevelRow & { novelId: number }>(
      `select l.id, n.external_id as "projectId", l.name, l.description, l.level, l.novel_id as "novelId"
       from level l join novel n on n.id = l.novel_id
       where l.id = $1 for update of l`,
      [id]
    )
    const current = currentResult.rows[0]
    if (!current) {
      await client.query('rollback')
      return null
    }
    if (patch.level !== undefined && patch.level !== current.level) {
      const existing = await client.query(
        'select 1 from level where novel_id = $1 and level = $2 and id <> $3 limit 1',
        [novelId, patch.level, id]
      )
      if (existing.rows[0]) {
        await client.query('rollback')
        throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
      }
    }
    const sets: string[] = []
    const params: unknown[] = []
    /** 添加param。 */
    const addParam = (value: unknown) => {
      params.push(value)
      return `$${params.length}`
    }
    if (patch.name !== undefined) {
      sets.push(`name = ${addParam(patch.name.trim())}`)
    }
    if (patch.level !== undefined) {
      sets.push(`level = ${addParam(patch.level)}`)
    }
    if (patch.description !== undefined) {
      sets.push(`description = ${addParam(patch.description?.trim() || null)}`)
    }
    sets.push('updated_at = now()')
    const idParam = addParam(id)
    const updated = await client.query<{
      /** ID。 */
      id: number
      /** 名称。 */
      name: string
      /** 描述。 */
      description: string | null
      /** 层级。 */
      level: number
    }>(
      `update level set ${sets.join(', ')} where id = ${idParam}
       returning id, name, description, level`,
      params
    )
    const row = updated.rows[0]!
    await client.query('commit')
    return {
      id: String(row.id),
      projectId: current.projectId,
      name: row.name,
      description: row.description,
      level: row.level
    }
  } catch (error) {
    await client.query('rollback').catch(() => {})
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, statusMessage: '同一部小说下层级已存在' })
    }
    throw error
  } finally {
    client.release()
  }
}

/** 删除层级。
 * @param levelId - 层级 ID
 */
export async function deleteLevel(
  levelId: string
): Promise<{ level: Level, removedNodes: number } | null> {
  const id = parseDbId(levelId)
  if (id === null) {
    return null
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ novelId: number }>(
      'select novel_id as "novelId" from level where id = $1',
      [id]
    )
    if (!found.rows[0]) {
      await client.query('rollback')
      return null
    }
    const novelId = found.rows[0].novelId
    await lockGroups(client, [`level:${novelId}`])
    const currentResult = await client.query<LevelRow & { novelId: number }>(
      `select l.id, n.external_id as "projectId", l.name, l.description, l.level, l.novel_id as "novelId"
       from level l join novel n on n.id = l.novel_id
       where l.id = $1 for update of l`,
      [id]
    )
    const current = currentResult.rows[0]
    if (!current) {
      await client.query('rollback')
      return null
    }
    const removed = await client.query(
      'delete from node where novel_id = $1 and level_id = $2 returning id',
      [novelId, id]
    )
    await client.query('delete from level where id = $1', [id])
    await client.query('commit')
    return {
      level: toLevel(current),
      removedNodes: removed.rowCount ?? 0
    }
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 迁移层级 节点列表。
 * @param fromLevelId - from 层级 ID
 * @param toLevelId - to 层级 ID
 */
export async function migrateLevelNodes(fromLevelId: string, toLevelId: string): Promise<number> {
  const fromId = parseDbId(fromLevelId)
  const toId = parseDbId(toLevelId)
  if (fromId !== null && toId !== null && fromId === toId) {
    throw createError({ statusCode: 400, statusMessage: '目标层级不能与当前层级相同' })
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const sourceResult = fromId === null
      ? null
      : await client.query<{ id: number, novelId: number }>(
          'select id, novel_id as "novelId" from level where id = $1',
          [fromId]
        )
    const source = sourceResult?.rows[0]
    const targetResult = toId === null
      ? null
      : await client.query<{ id: number, novelId: number }>(
          'select id, novel_id as "novelId" from level where id = $1',
          [toId]
        )
    const target = targetResult?.rows[0]
    if (!source || !target || source.novelId !== target.novelId) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '层级不存在或不属于同一部小说' })
    }
    await lockGroups(client, [`level:${source.novelId}`])
    const migrated = await client.query(
      `update node set level_id = $1, updated_at = now()
       where novel_id = $2 and level_id = $3`,
      [target.id, source.novelId, source.id]
    )
    await client.query('commit')
    return migrated.rowCount ?? 0
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 列出节点类型列表。
 * @param projectId - 项目 ID
 */
export async function listNodeTypes(projectId: string): Promise<NodeType[]> {
  const result = await pool.query<NodeTypeRow>(
    `${NODE_TYPE_SELECT} where n.external_id = $1 order by nt.sort_order asc, nt.id asc`,
    [projectId]
  )
  return result.rows.map(toNodeType)
}

/** 处理reorder 节点 类型 Group。
 * @param client - client
 * @param novelId - 小说 ID
 * @param orderedIds - ordered ID 列表
 */
async function reorderNodeTypeGroup(
  client: PoolClient,
  novelId: number,
  orderedIds: number[]
): Promise<void> {
  if (!orderedIds.length) {
    return
  }
  const currentResult = await client.query<{ max: number }>(
    'select coalesce(max(sort_order), 0)::int as max from node_type where novel_id = $1',
    [novelId]
  )
  const maxCurrent = currentResult.rows[0]?.max ?? 0
  const finalOrders = orderedIds.map((_, index) => (index + 1) * SORT_ORDER_STEP)
  const maxFinal = finalOrders[finalOrders.length - 1] ?? 0
  const base = Math.max(maxCurrent, maxFinal) + SORT_ORDER_STEP
  const temporaryOrders = orderedIds.map((_, index) => base + (index + 1) * SORT_ORDER_STEP)
  await client.query(
    `update node_type nt
     set sort_order = u.sort_order
     from unnest($1::int[], $2::int[]) as u(node_type_id, sort_order)
     where nt.novel_id = $3 and nt.id = u.node_type_id`,
    [orderedIds, temporaryOrders, novelId]
  )
  await client.query(
    `update node_type nt
     set sort_order = u.sort_order, updated_at = now()
     from unnest($1::int[], $2::int[]) as u(node_type_id, sort_order)
     where nt.novel_id = $3 and nt.id = u.node_type_id`,
    [orderedIds, finalOrders, novelId]
  )
}

/** 创建节点类型。
 * @param input - 输入
 */
export async function createNodeType(input: NodeTypeCreateInput): Promise<NodeType> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novelResult = await client.query<{ id: number }>(
      'select id from novel where external_id = $1',
      [input.projectId]
    )
    const novel = novelResult.rows[0]
    if (!novel) {
      await client.query('rollback')
      throw createError({ statusCode: 404, statusMessage: '小说不存在' })
    }
    const novelId = novel.id
    await lockGroups(client, [`node_type:${novelId}`])
    const duplicate = await client.query(
      'select 1 from node_type where novel_id = $1 and type = $2 limit 1',
      [novelId, input.type]
    )
    if (duplicate.rows[0]) {
      await client.query('rollback')
      throw createError({ statusCode: 409, statusMessage: '同一部小说下 type 已存在' })
    }

    const existingTypes = await client.query<{ id: number, sortOrder: number }>(
      `select id, sort_order as "sortOrder"
       from node_type where novel_id = $1 order by sort_order asc, id asc`,
      [novelId]
    )
    const existingRows = existingTypes.rows
    const maxExisting = existingRows.reduce((max, row) => Math.max(max, row.sortOrder), 0)
    let requestedSortOrder = input.sortOrder
    let insertPosition = -1
    if (requestedSortOrder !== undefined) {
      const conflict = await client.query(
        'select 1 from node_type where novel_id = $1 and sort_order = $2 limit 1',
        [novelId, requestedSortOrder]
      )
      if (conflict.rows[0]) {
        insertPosition = existingRows.findIndex(row => row.sortOrder >= requestedSortOrder!)
        if (insertPosition < 0) {
          insertPosition = existingRows.length
        }
        requestedSortOrder = maxExisting + SORT_ORDER_STEP
      }
    } else {
      requestedSortOrder = maxExisting + SORT_ORDER_STEP
    }

    const inserted = await client.query<{
      /** ID。 */
      id: number
      /** 类型。 */
      type: string
      /** 名称。 */
      name: string
      /** 描述。 */
      description: string | null
      /** 图标。 */
      icon: string | null
      /** 颜色。 */
      color: string | null
      /** 字段列表。 */
      fields: NodeTypeField[]
      /** 排序值。 */
      sortOrder: number
      /** 元数据。 */
      meta: Record<string, unknown>
    }>(
      `insert into node_type
         (novel_id, type, name, description, icon, color, fields, sort_order, meta)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, '{}'::jsonb)
       returning id, type, name, description, icon, color, fields,
         sort_order as "sortOrder", meta`,
      [
        novelId,
        input.type,
        input.name.trim(),
        input.description ?? null,
        input.icon ?? 'i-lucide-shapes',
        input.color,
        JSON.stringify(input.fields ?? []),
        requestedSortOrder
      ]
    )
    const row = inserted.rows[0]!
    if (insertPosition >= 0) {
      const existingIds = existingRows.map(item => item.id)
      const orderedIds = [
        ...existingIds.slice(0, insertPosition),
        row.id,
        ...existingIds.slice(insertPosition)
      ]
      await reorderNodeTypeGroup(client, novelId, orderedIds)
    }
    const finalResult = await client.query<NodeTypeRow>(
      `${NODE_TYPE_SELECT} where nt.id = $1`,
      [row.id]
    )
    await client.query('commit')
    return toNodeType(finalResult.rows[0] ?? { ...row, projectId: input.projectId })
  } catch (error) {
    await client.query('rollback').catch(() => {})
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, statusMessage: '同一部小说下 type 已存在' })
    }
    throw error
  } finally {
    client.release()
  }
}

/** 更新节点类型。
 * @param typeId - 类型 ID
 * @param patch - 更新内容
 */
export async function updateNodeType(
  typeId: string,
  patch: NodeTypeUpdateInput
): Promise<boolean> {
  const id = parseDbId(typeId)
  if (id === null) {
    return false
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ novelId: number }>(
      'select novel_id as "novelId" from node_type where id = $1',
      [id]
    )
    if (!found.rows[0]) {
      await client.query('rollback')
      return false
    }
    const novelId = found.rows[0].novelId
    await lockGroups(client, [`node_type:${novelId}`])
    const currentResult = await client.query<{ id: number, type: string, sortOrder: number }>(
      `select id, type, sort_order as "sortOrder" from node_type
       where id = $1 and novel_id = $2 for update`,
      [id, novelId]
    )
    const current = currentResult.rows[0]
    if (!current) {
      await client.query('rollback')
      return false
    }

    if (patch.type !== undefined && patch.type !== current.type) {
      const duplicate = await client.query(
        'select 1 from node_type where novel_id = $1 and type = $2 and id <> $3 limit 1',
        [novelId, patch.type, id]
      )
      if (duplicate.rows[0]) {
        await client.query('rollback')
        throw createError({ statusCode: 409, statusMessage: '同一部小说下 type 已存在' })
      }
    }

    const sets: string[] = []
    const params: unknown[] = []
    /** 添加param。 */
    const addParam = (value: unknown) => {
      params.push(value)
      return `$${params.length}`
    }
    if (patch.type !== undefined) {
      sets.push(`type = ${addParam(patch.type)}`)
    }
    if (patch.name !== undefined) {
      sets.push(`name = ${addParam(patch.name.trim())}`)
    }
    if (patch.description !== undefined) {
      sets.push(`description = ${addParam(patch.description)}`)
    }
    if (patch.icon !== undefined) {
      sets.push(`icon = ${addParam(patch.icon)}`)
    }
    if (patch.color !== undefined) {
      sets.push(`color = ${addParam(patch.color)}`)
    }
    if (patch.fields !== undefined) {
      sets.push(`fields = ${addParam(JSON.stringify(patch.fields))}::jsonb`)
    }
    if (patch.meta !== undefined) {
      sets.push(`meta = ${addParam(JSON.stringify(patch.meta))}::jsonb`)
    }

    let needsReorder = false
    let orderedIds: number[] = []
    if (patch.sortOrder !== undefined && patch.sortOrder !== current.sortOrder) {
      const conflict = await client.query(
        'select 1 from node_type where novel_id = $1 and sort_order = $2 and id <> $3 limit 1',
        [novelId, patch.sortOrder, id]
      )
      if (conflict.rows[0]) {
        const allTypes = await client.query<{ id: number, sortOrder: number }>(
          `select id, sort_order as "sortOrder"
           from node_type where novel_id = $1 order by sort_order asc, id asc`,
          [novelId]
        )
        const siblingIds = allTypes.rows.filter(row => row.id !== id).map(row => row.id)
        const siblingSortOrders = new Map(allTypes.rows.map(row => [row.id, row.sortOrder]))
        let insertIndex = siblingIds.findIndex(
          siblingId => (siblingSortOrders.get(siblingId) ?? 0) >= patch.sortOrder!
        )
        if (insertIndex < 0) {
          insertIndex = siblingIds.length
        }
        orderedIds = [
          ...siblingIds.slice(0, insertIndex),
          id,
          ...siblingIds.slice(insertIndex)
        ]
        needsReorder = true
      } else {
        sets.push(`sort_order = ${addParam(patch.sortOrder)}`)
      }
    } else if (patch.sortOrder !== undefined) {
      sets.push(`sort_order = ${addParam(patch.sortOrder)}`)
    }

    sets.push('updated_at = now()')
    if (sets.length > 1 || patch.type !== undefined || patch.name !== undefined
      || patch.description !== undefined || patch.icon !== undefined || patch.color !== undefined
      || patch.fields !== undefined || patch.meta !== undefined) {
      const idParam = addParam(id)
      await client.query(`update node_type set ${sets.join(', ')} where id = ${idParam}`, params)
    } else {
      await client.query('update node_type set updated_at = now() where id = $1', [id])
    }
    if (needsReorder) {
      await reorderNodeTypeGroup(client, novelId, orderedIds)
    }
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, statusMessage: '同一部小说下 type 已存在' })
    }
    throw error
  } finally {
    client.release()
  }
}

/** 删除节点类型。
 * @param typeId - 类型 ID
 */
export async function deleteNodeType(typeId: string): Promise<boolean> {
  const id = parseDbId(typeId)
  if (id === null) {
    return false
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ novelId: number }>(
      'select novel_id as "novelId" from node_type where id = $1',
      [id]
    )
    if (!found.rows[0]) {
      await client.query('rollback')
      return false
    }
    const novelId = found.rows[0].novelId
    await lockGroups(client, [`node_type:${novelId}`])
    const current = await client.query(
      'select 1 from node_type where id = $1 and novel_id = $2 for update',
      [id, novelId]
    )
    if (!current.rows[0]) {
      await client.query('rollback')
      return false
    }
    const inUse = await client.query(
      'select 1 from node where node_type_id = $1 limit 1',
      [id]
    )
    if (inUse.rows[0]) {
      await client.query('rollback')
      return false
    }
    await client.query('delete from node_type where id = $1', [id])
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23503') {
      return false
    }
    throw error
  } finally {
    client.release()
  }
}

/** 移动节点 类型 顺序。
 * @param typeId - 类型 ID
 * @param targetTypeId - target 类型 ID
 * @param position - 位置
 */
export async function moveNodeTypeOrder(
  typeId: string,
  targetTypeId: string,
  position: OrderPosition
): Promise<boolean> {
  const sourceId = parseDbId(typeId)
  const targetId = parseDbId(targetTypeId)
  if (sourceId === null || targetId === null || sourceId === targetId) {
    return false
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const rows = await client.query<{ id: number, novelId: number }>(
      `select id, novel_id as "novelId" from node_type where id = any($1::int[])`,
      [[sourceId, targetId]]
    )
    const source = rows.rows.find(row => row.id === sourceId)
    const target = rows.rows.find(row => row.id === targetId)
    if (!source || !target || source.novelId !== target.novelId) {
      await client.query('rollback')
      return false
    }
    const novelId = source.novelId
    await lockGroups(client, [`node_type:${novelId}`])
    const allTypes = await client.query<{ id: number }>(
      'select id from node_type where novel_id = $1 order by sort_order asc, id asc',
      [novelId]
    )
    const siblings = allTypes.rows.map(row => row.id).filter(id => id !== sourceId)
    const targetIndex = siblings.indexOf(targetId)
    if (targetIndex < 0) {
      await client.query('rollback')
      return false
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    const orderedIds = [
      ...siblings.slice(0, insertIndex),
      sourceId,
      ...siblings.slice(insertIndex)
    ]
    await reorderNodeTypeGroup(client, novelId, orderedIds)
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 列出节点列表。
 * @param projectId - 项目 ID
 */
export async function listNodes(projectId: string): Promise<CanonNode[]> {
  const result = await pool.query<NodeRow>(
    `${NODE_SELECT} where n.external_id = $1 order by nd.id asc`,
    [projectId]
  )
  return result.rows.map(toNode)
}

/** 获取节点。
 * @param nodeId - 节点 ID
 */
export async function getNode(nodeId: string): Promise<CanonNode | null> {
  const id = parseDbId(nodeId)
  if (id === null) {
    return null
  }
  const result = await pool.query<NodeRow>(`${NODE_SELECT} where nd.id = $1`, [id])
  return result.rows[0] ? toNode(result.rows[0]) : null
}

/** 创建节点。
 * @param input - 输入
 */
export async function createNode(input: NodeCreateInput): Promise<CanonNode> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novelResult = await client.query<{ id: number }>(
      'select id from novel where external_id = $1',
      [input.projectId]
    )
    const novel = novelResult.rows[0]
    if (!novel) {
      await client.query('rollback')
      throw createError({ statusCode: 404, statusMessage: '小说不存在' })
    }
    const nodeTypeId = parseDbId(input.nodeTypeId)
    const levelId = parseDbId(input.levelId)
    if (nodeTypeId === null || levelId === null) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '节点类型或层级不存在' })
    }
    const refs = await client.query<{ nodeTypeOk: boolean, levelOk: boolean }>(
      `select
         exists(select 1 from node_type where novel_id = $1 and id = $2) as "nodeTypeOk",
         exists(select 1 from level where novel_id = $1 and id = $3) as "levelOk"`,
      [novel.id, nodeTypeId, levelId]
    )
    if (!refs.rows[0]?.nodeTypeOk || !refs.rows[0]?.levelOk) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '节点类型或层级不存在' })
    }
    const inserted = await client.query<NodeRow & { novelId: number }>(
      `insert into node (novel_id, node_type_id, level_id, name, description, data, meta)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
       returning id, node_type_id as "nodeTypeId", level_id as "levelId",
         name, description, data, meta`,
      [
        novel.id,
        nodeTypeId,
        levelId,
        input.name.trim(),
        input.description?.trim() || null,
        JSON.stringify(input.data ?? {}),
        JSON.stringify(input.meta ?? {})
      ]
    )
    const row = inserted.rows[0]!
    await client.query('commit')
    return toNode({ ...row, projectId: input.projectId })
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 更新节点。
 * @param nodeId - 节点 ID
 * @param patch - 更新内容
 */
export async function updateNode(
  nodeId: string,
  patch: NodeUpdateInput
): Promise<CanonNode | null> {
  const id = parseDbId(nodeId)
  if (id === null) {
    return null
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const currentResult = await client.query<NodeRow & { novelId: number }>(
      `select nd.id, n.external_id as "projectId", nd.novel_id as "novelId",
         nd.node_type_id as "nodeTypeId", nd.level_id as "levelId",
         nd.name, nd.description, nd.data, nd.meta
       from node nd
       join novel n on n.id = nd.novel_id
       where nd.id = $1 for update of nd`,
      [id]
    )
    const current = currentResult.rows[0]
    if (!current) {
      await client.query('rollback')
      return null
    }
    const nodeTypeId = patch.nodeTypeId !== undefined
      ? parseDbId(patch.nodeTypeId)
      : current.nodeTypeId
    const levelId = patch.levelId !== undefined
      ? parseDbId(patch.levelId)
      : current.levelId
    if (nodeTypeId === null || levelId === null) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '节点类型或层级不存在' })
    }
    if (patch.nodeTypeId !== undefined || patch.levelId !== undefined) {
      const refs = await client.query<{ nodeTypeOk: boolean, levelOk: boolean }>(
        `select
           exists(select 1 from node_type where novel_id = $1 and id = $2) as "nodeTypeOk",
           exists(select 1 from level where novel_id = $1 and id = $3) as "levelOk"`,
        [current.novelId, nodeTypeId, levelId]
      )
      if (!refs.rows[0]?.nodeTypeOk || !refs.rows[0]?.levelOk) {
        await client.query('rollback')
        throw createError({ statusCode: 400, statusMessage: '节点类型或层级不存在' })
      }
    }
    const sets: string[] = []
    const params: unknown[] = []
    /** 添加param。 */
    const addParam = (value: unknown) => {
      params.push(value)
      return `$${params.length}`
    }
    if (patch.nodeTypeId !== undefined) {
      sets.push(`node_type_id = ${addParam(nodeTypeId)}`)
    }
    if (patch.levelId !== undefined) {
      sets.push(`level_id = ${addParam(levelId)}`)
    }
    if (patch.name !== undefined) {
      sets.push(`name = ${addParam(patch.name.trim())}`)
    }
    if (patch.description !== undefined) {
      sets.push(`description = ${addParam(patch.description)}`)
    }
    if (patch.data !== undefined) {
      sets.push(`data = ${addParam(JSON.stringify(patch.data))}::jsonb`)
    }
    if (patch.meta !== undefined) {
      sets.push(`meta = ${addParam(JSON.stringify(patch.meta))}::jsonb`)
    }
    sets.push('updated_at = now()')
    const idParam = addParam(id)
    const updated = await client.query<NodeRow>(
      `update node
       set ${sets.join(', ')}
       where id = ${idParam}
       returning id, node_type_id as "nodeTypeId", level_id as "levelId",
         name, description, data, meta`,
      params
    )
    const row = updated.rows[0]!
    await client.query('commit')
    return toNode({ ...row, projectId: current.projectId })
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 删除节点。
 * @param nodeId - 节点 ID
 */
export async function deleteNode(nodeId: string): Promise<boolean> {
  const id = parseDbId(nodeId)
  if (id === null) {
    return false
  }
  const result = await pool.query('delete from node where id = $1', [id])
  return (result.rowCount ?? 0) > 0
}

/** 列出校验 规则列表。
 * @param projectId - 项目 ID
 */
export async function listValidationRules(projectId: string): Promise<ValidationRule[]> {
  const result = await pool.query<ValidationRuleRow>(
    `${RULE_SELECT} where n.external_id = $1 order by r.id asc`,
    [projectId]
  )
  return result.rows.map(toValidationRule)
}

/** 创建校验 规则。
 * @param projectId - 项目 ID
 * @param input - 输入
 */
export async function createValidationRule(
  projectId: string,
  input: ValidationRuleCreateInput
): Promise<ValidationRule> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novel = await client.query<{ id: number }>(
      'select id from novel where external_id = $1',
      [projectId]
    )
    if (!novel.rows[0]) {
      await client.query('rollback')
      throw createError({ statusCode: 404, statusMessage: '小说不存在' })
    }
    const inserted = await client.query<Omit<ValidationRuleRow, 'projectId'>>(
      `insert into validation_rule
         (novel_id, name, description, instruction, severity, enabled)
       values ($1, $2, $3, $4, $5, $6)
       returning id, name, description, instruction, severity, enabled,
         updated_at as "updatedAt"`,
      [
        novel.rows[0].id,
        input.name.trim(),
        input.description?.trim() ?? '',
        input.instruction.trim(),
        input.severity,
        input.enabled ?? true
      ]
    )
    const row = inserted.rows[0]!
    await client.query('commit')
    return toValidationRule({ ...row, projectId })
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 更新校验 规则。
 * @param ruleId - 规则 ID
 * @param patch - 更新内容
 */
export async function updateValidationRule(
  ruleId: string,
  patch: ValidationRuleUpdateInput
): Promise<ValidationRule | null> {
  const id = parseDbId(ruleId)
  if (id === null) {
    return null
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const currentResult = await client.query<ValidationRuleRow>(
      `${RULE_SELECT} where r.id = $1 for update of r`,
      [id]
    )
    const current = currentResult.rows[0]
    if (!current) {
      await client.query('rollback')
      return null
    }
    const sets: string[] = []
    const params: unknown[] = []
    /** 添加param。 */
    const addParam = (value: unknown) => {
      params.push(value)
      return `$${params.length}`
    }
    if (patch.name !== undefined) {
      sets.push(`name = ${addParam(patch.name.trim())}`)
    }
    if (patch.description !== undefined) {
      sets.push(`description = ${addParam(patch.description.trim())}`)
    }
    if (patch.instruction !== undefined) {
      sets.push(`instruction = ${addParam(patch.instruction.trim())}`)
    }
    if (patch.severity !== undefined) {
      sets.push(`severity = ${addParam(patch.severity)}`)
    }
    if (patch.enabled !== undefined) {
      sets.push(`enabled = ${addParam(patch.enabled)}`)
    }
    sets.push('updated_at = now()')
    const idParam = addParam(id)
    const updated = await client.query<Omit<ValidationRuleRow, 'projectId'>>(
      `update validation_rule set ${sets.join(', ')} where id = ${idParam}
       returning id, name, description, instruction, severity, enabled,
         updated_at as "updatedAt"`,
      params
    )
    const row = updated.rows[0]!
    await client.query('commit')
    return toValidationRule({ ...row, projectId: current.projectId })
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 删除校验 规则。
 * @param ruleId - 规则 ID
 */
export async function deleteValidationRule(ruleId: string): Promise<boolean> {
  const id = parseDbId(ruleId)
  if (id === null) {
    return false
  }
  const result = await pool.query('delete from validation_rule where id = $1', [id])
  return (result.rowCount ?? 0) > 0
}

/** 获取项目 章节列表。
 * @param projectId - 项目 ID
 */
export async function getProjectChapters(projectId: string): Promise<Chapter[]> {
  const result = await pool.query<ChapterRow>(
    `${CHAPTER_DETAIL_SELECT} where n.external_id = $1 ${CHAPTER_ORDER}`,
    [projectId]
  )
  return result.rows.map(toChapter)
}

/** 获取章节详情。
 * @param chapterId - 章节 ID
 */
export async function getChapterDetail(chapterId: string): Promise<Chapter | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const result = await pool.query<ChapterRow>(
    `${CHAPTER_DETAIL_SELECT} where c.id = $1`,
    [id]
  )
  const row = result.rows[0]
  return row ? toChapter(row) : null
}

/** 获取章节分页。
 * @param projectId - 项目 ID
 * @param volumeId - 分卷 ID
 * @param page - 页码
 * @param pageSize - 页码 大小
 */
export async function getChapterPage(
  projectId: string,
  volumeId: string,
  page: number,
  pageSize: number
): Promise<ChapterPage | null> {
  const volumeIdNumber = parseDbId(volumeId)
  if (volumeIdNumber === null) {
    return null
  }
  const volume = await pool.query<{ id: number }>(
    `select v.id
     from volume v
     join novel n on n.id = v.novel_id
     where n.external_id = $1 and v.id = $2`,
    [projectId, volumeIdNumber]
  )
  if (!volume.rows[0]) {
    return null
  }
  const totalResult = await pool.query<{ count: number }>(
    'select count(*)::int as count from chapter_volume where volume_id = $1',
    [volumeIdNumber]
  )
  const total = totalResult.rows[0]?.count ?? 0
  const offset = (page - 1) * pageSize
  const items = await pool.query<ChapterBaseRow>(
    `${CHAPTER_BASE_SELECT}
     where cv.volume_id = $1
     order by cv.sort_order asc, c.id asc
     limit $2 offset $3`,
    [volumeIdNumber, pageSize, offset]
  )
  return {
    items: items.rows.map(toChapterSummary),
    total,
    page,
    pageSize
  }
}

/** 获取章节 Stats。
 * @param projectId - 项目 ID
 */
export async function getChapterStats(projectId: string): Promise<ChapterStats | null> {
  const existing = await pool.query('select 1 from novel where external_id = $1 limit 1', [projectId])
  if (!existing.rows[0]) {
    return null
  }
  const result = await pool.query<{ volumeId: number, count: number }>(
    `select v.id as "volumeId", count(cv.chapter_id)::int as count
     from volume v
     left join chapter_volume cv on cv.volume_id = v.id
     join novel n on n.id = v.novel_id
     where n.external_id = $1
     group by v.id, v.sort_order
     order by v.sort_order asc, v.id asc`,
    [projectId]
  )
  const volumes = result.rows.map(row => ({
    volumeId: String(row.volumeId),
    count: row.count
  }))
  return {
    total: volumes.reduce((total, volume) => total + volume.count, 0),
    volumes
  }
}

/** 获取continue 章节。
 * @param projectId - 项目 ID
 */
export async function getContinueChapter(projectId: string): Promise<ChapterSummary | null> {
  const result = await pool.query<ChapterBaseRow>(
    `${CHAPTER_BASE_SELECT} where n.external_id = $1 ${CHAPTER_ORDER}`,
    [projectId]
  )
  const chapters = result.rows.map(toChapterSummary)
  const chapter = chapters.find(item => item.status === 'draft')
    ?? chapters.find(item => item.status === 'review')
    ?? [...chapters].reverse().find(item => item.status === 'canon')
    ?? chapters[0]
  return chapter ?? null
}

/** 刷新小说 Stats。
 * @param client - client
 * @param novelId - 小说 ID
 */
async function refreshNovelStats(client: PoolClient, novelId: number): Promise<void> {
  await client.query(
    `update novel n
     set chapter_count = (select count(*)::int from chapter c where c.novel_id = n.id),
         word_count = (select coalesce(sum(c.word_count), 0)::int from chapter c where c.novel_id = n.id),
         updated_at = now()
     where n.id = $1`,
    [novelId]
  )
}

/** 添加章节。
 * @param projectId - 项目 ID
 * @param input - 输入
 */
export async function addChapter(
  projectId: string,
  input: { volumeId?: string, title?: string }
): Promise<Chapter | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novelResult = await client.query<{ id: number }>(
      'select id from novel where external_id = $1',
      [projectId]
    )
    const novel = novelResult.rows[0]
    if (!novel) {
      await client.query('rollback')
      return null
    }
    let volumeRow: { id: number, title: string } | undefined
    if (input.volumeId !== undefined) {
      const volumeIdNumber = parseDbId(input.volumeId)
      if (volumeIdNumber === null) {
        await client.query('rollback')
        return null
      }
      const volumeResult = await client.query<{ id: number, title: string }>(
        'select id, title from volume where id = $1 and novel_id = $2',
        [volumeIdNumber, novel.id]
      )
      volumeRow = volumeResult.rows[0]
    } else {
      const volumeResult = await client.query<{ id: number, title: string }>(
        'select id, title from volume where novel_id = $1 order by sort_order desc, id desc limit 1',
        [novel.id]
      )
      volumeRow = volumeResult.rows[0]
    }
    if (!volumeRow) {
      await client.query('rollback')
      return null
    }
    await lockGroups(client, [`chapter_volume:${volumeRow.id}`])
    await client.query('select id from novel where id = $1 for update', [novel.id])
    const volumeResult = await client.query<{ id: number, title: string }>(
      'select id, title from volume where id = $1 and novel_id = $2',
      [volumeRow.id, novel.id]
    )
    const volume = volumeResult.rows[0]
    if (!volume) {
      await client.query('rollback')
      return null
    }
    const maxResult = await client.query<{ max: number }>(
      'select coalesce(max(sort_order), 0)::int as max from chapter_volume where volume_id = $1',
      [volume.id]
    )
    const sortOrder = (maxResult.rows[0]?.max ?? 0) + SORT_ORDER_STEP
    const title = input.title?.trim() || '未命名章节'
    const inserted = await client.query<{
      /** ID。 */
      id: number
      /** 标题。 */
      title: string
      /** 摘要。 */
      summary: string
      /** 正文。 */
      content: string
      /** 状态。 */
      status: string
      /** 字数。 */
      wordCount: number
      /** 更新时间时间。 */
      updatedAt: Date | string
    }>(
      `insert into chapter (novel_id, title, summary, content, status, word_count)
       values ($1, $2, $3, $4, 'draft', 0)
       returning id, title, summary, content, status,
         word_count as "wordCount", updated_at as "updatedAt"`,
      [novel.id, title, '尚未填写摘要', '']
    )
    const chapter = inserted.rows[0]!
    await client.query(
      `insert into chapter_volume (novel_id, chapter_id, volume_id, sort_order)
       values ($1, $2, $3, $4)`,
      [novel.id, chapter.id, volume.id, sortOrder]
    )
    await refreshNovelStats(client, novel.id)
    await client.query('commit')
    return {
      id: String(chapter.id),
      projectId,
      volume: volume.title,
      title: chapter.title,
      status: chapter.status as Chapter['status'],
      words: chapter.wordCount,
      updatedAt: formatRelativeTime(chapter.updatedAt),
      summary: chapter.summary,
      content: chapter.content,
      sortOrder
    }
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 更新章节。
 * @param chapterId - 章节 ID
 * @param patch - 更新内容
 */
export async function updateChapter(
  chapterId: string,
  patch: { title?: string, summary?: string, content?: string }
): Promise<Chapter | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ novelId: number }>(
      'select novel_id as "novelId" from chapter where id = $1',
      [id]
    )
    if (!found.rows[0]) {
      await client.query('rollback')
      return null
    }
    const novelId = found.rows[0].novelId
    await client.query('select id from novel where id = $1 for update', [novelId])
    const current = await client.query(
      'select id from chapter where id = $1 for update',
      [id]
    )
    if (!current.rows[0]) {
      await client.query('rollback')
      return null
    }
    const sets: string[] = []
    const params: unknown[] = []
    /** 添加param。 */
    const addParam = (value: unknown) => {
      params.push(value)
      return `$${params.length}`
    }
    if (patch.title !== undefined) {
      sets.push(`title = ${addParam(patch.title)}`)
    }
    if (patch.summary !== undefined) {
      sets.push(`summary = ${addParam(patch.summary)}`)
    }
    if (patch.content !== undefined) {
      sets.push(`content = ${addParam(patch.content)}`)
      sets.push(`word_count = ${addParam(countWords(patch.content))}`)
    }
    sets.push('updated_at = now()')
    const idParam = addParam(id)
    await client.query(`update chapter set ${sets.join(', ')} where id = ${idParam}`, params)
    if (patch.content !== undefined) {
      await refreshNovelStats(client, novelId)
    }
    await client.query('commit')
    return getChapterDetail(chapterId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 保存任务 章节 草稿。
 * @param projectId - 项目 ID
 * @param taskId - 任务 ID
 * @param revision - 版本标识
 * @param patch - 更新内容
 */
export async function saveTaskChapterDraft(
  projectId: string,
  taskId: string,
  revision: string,
  patch: { title: string, summary: string, content: string }
): Promise<{ id: string, revision: string }> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const novel = await client.query<{ id: number }>(
      'select id from novel where external_id = $1 for update', [projectId]
    )
    if (!novel.rows[0]) throw new Error('未找到作品')
    const target = await client.query<{ id: number }>(
      `select c.id from chapter c
       join goal g on g.novel_id = c.novel_id and g.chapter_id = c.id
       join task t on t.novel_id = g.novel_id and t.goal_id = g.id
       where c.novel_id = $1 and t.id = $2
         and t.role in ('author', 'style_editor') and t.status in ('queued', 'running')
         and c.status = 'draft' and c.updated_at::text = $3
       for update of c, t`,
      [novel.rows[0].id, taskId, revision]
    )
    if (!target.rows[0]) throw new Error('草稿已变更或任务不可写入，请重新读取')
    const saved = await client.query<{ id: number, revision: string }>(
      `update chapter set title = $2, summary = $3, content = $4,
         word_count = $5, updated_at = clock_timestamp()
       where id = $1 returning id, updated_at::text as revision`,
      [target.rows[0].id, patch.title, patch.summary, patch.content, countWords(patch.content)]
    )
    await refreshNovelStats(client, novel.rows[0].id)
    await client.query('commit')
    return { id: String(saved.rows[0]!.id), revision: saved.rows[0]!.revision }
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 删除章节。
 * @param chapterId - 章节 ID
 */
export async function deleteChapter(chapterId: string): Promise<boolean> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return false
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ novelId: number }>(
      'select novel_id as "novelId" from chapter where id = $1',
      [id]
    )
    if (!found.rows[0]) {
      await client.query('rollback')
      return false
    }
    const novelId = found.rows[0].novelId
    await client.query('select id from novel where id = $1 for update', [novelId])
    const deleted = await client.query('delete from chapter where id = $1', [id])
    if ((deleted.rowCount ?? 0) === 0) {
      await client.query('rollback')
      return false
    }
    await refreshNovelStats(client, novelId)
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 提交章节。
 * @param chapterId - 章节 ID
 */
export async function submitChapter(chapterId: string): Promise<boolean> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return false
  }
  const result = await pool.query(
    `update chapter set status = 'review', updated_at = now() where id = $1`,
    [id]
  )
  return (result.rowCount ?? 0) > 0
}

/** 移动章节。
 * @param chapterId - 章节 ID
 * @param targetVolumeId - target 分卷 ID
 */
export async function moveChapter(
  chapterId: string,
  targetVolumeId: string
): Promise<Chapter | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const targetId = parseDbId(targetVolumeId)
  const client = await pool.connect()
  try {
    await client.query('begin')
    const chapterResult = await client.query<{
      /** ID。 */
      id: number
      /** 小说ID。 */
      novelId: number
      /** 分卷ID。 */
      volumeId: number | null
    }>(
      `select c.id, c.novel_id as "novelId", cv.volume_id as "volumeId"
       from chapter c
       left join chapter_volume cv on cv.chapter_id = c.id
       where c.id = $1`,
      [id]
    )
    const chapter = chapterResult.rows[0]
    if (!chapter) {
      await client.query('rollback')
      return null
    }
    const targetResult = targetId === null
      ? null
      : await client.query<{ id: number, novelId: number }>(
          'select id, novel_id as "novelId" from volume where id = $1',
          [targetId]
        )
    const target = targetResult?.rows[0]
    if (!target || target.novelId !== chapter.novelId) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '目标卷不存在或不属于同一部小说' })
    }
    if (target.id === chapter.volumeId) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '目标卷不能与当前卷相同' })
    }
    await lockGroups(client, [`chapter_volume:${target.id}`])
    await client.query('select id from novel where id = $1 for update', [chapter.novelId])
    await client.query('select id from chapter where id = $1 for update', [id])
    const targetCheck = await client.query<{ id: number, title: string }>(
      'select id, title from volume where id = $1 and novel_id = $2',
      [target.id, chapter.novelId]
    )
    if (!targetCheck.rows[0]) {
      await client.query('rollback')
      throw createError({ statusCode: 400, statusMessage: '目标卷不存在或不属于同一部小说' })
    }
    const maxResult = await client.query<{ max: number }>(
      'select coalesce(max(sort_order), 0)::int as max from chapter_volume where volume_id = $1',
      [target.id]
    )
    const nextOrder = (maxResult.rows[0]?.max ?? 0) + SORT_ORDER_STEP
    const updated = await client.query(
      `update chapter_volume
       set volume_id = $1, sort_order = $2
       where chapter_id = $3`,
      [target.id, nextOrder, id]
    )
    if ((updated.rowCount ?? 0) === 0) {
      await client.query(
        `insert into chapter_volume (novel_id, chapter_id, volume_id, sort_order)
         values ($1, $2, $3, $4)`,
        [chapter.novelId, id, target.id, nextOrder]
      )
    }
    await client.query('update chapter set updated_at = now() where id = $1', [id])
    await client.query('update novel set updated_at = now() where id = $1', [chapter.novelId])
    await client.query('commit')
    return getChapterDetail(chapterId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 处理reorder 章节 分卷 Group。
 * @param client - client
 * @param volumeId - 分卷 ID
 * @param orderedIds - ordered ID 列表
 */
async function reorderChapterVolumeGroup(
  client: PoolClient,
  volumeId: number,
  orderedIds: number[]
): Promise<void> {
  if (!orderedIds.length) {
    return
  }
  const currentResult = await client.query<{ max: number }>(
    'select coalesce(max(sort_order), 0)::int as max from chapter_volume where volume_id = $1',
    [volumeId]
  )
  const maxCurrent = currentResult.rows[0]?.max ?? 0
  const finalOrders = orderedIds.map((_, index) => (index + 1) * SORT_ORDER_STEP)
  const maxFinal = finalOrders[finalOrders.length - 1] ?? 0
  const base = Math.max(maxCurrent, maxFinal) + SORT_ORDER_STEP
  const temporaryOrders = orderedIds.map((_, index) => base + (index + 1) * SORT_ORDER_STEP)
  await client.query(
    `update chapter_volume cv
     set sort_order = u.sort_order
     from unnest($1::int[], $2::int[]) as u(chapter_id, sort_order)
     where cv.volume_id = $3 and cv.chapter_id = u.chapter_id`,
    [orderedIds, temporaryOrders, volumeId]
  )
  await client.query(
    `update chapter_volume cv
     set sort_order = u.sort_order
     from unnest($1::int[], $2::int[]) as u(chapter_id, sort_order)
     where cv.volume_id = $3 and cv.chapter_id = u.chapter_id`,
    [orderedIds, finalOrders, volumeId]
  )
}

/** 移动章节 顺序。
 * @param chapterId - 章节 ID
 * @param targetChapterId - target 章节 ID
 * @param position - 位置
 */
export async function moveChapterOrder(
  chapterId: string,
  targetChapterId: string,
  position: OrderPosition
): Promise<boolean> {
  const sourceId = parseDbId(chapterId)
  const targetId = parseDbId(targetChapterId)
  if (sourceId === null || targetId === null || sourceId === targetId) {
    return false
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const sourceResult = await client.query<{ volumeId: number }>(
      `select cv.volume_id as "volumeId"
       from chapter c
       join chapter_volume cv on cv.chapter_id = c.id
       where c.id = $1`,
      [sourceId]
    )
    const volumeId = sourceResult.rows[0]?.volumeId
    if (volumeId === undefined) {
      await client.query('rollback')
      return false
    }
    await lockGroups(client, [`chapter_volume:${volumeId}`])
    const rows = await client.query<{ chapterId: number }>(
      `select chapter_id as "chapterId"
       from chapter_volume
       where volume_id = $1
       order by sort_order asc, chapter_id asc`,
      [volumeId]
    )
    const ids = rows.rows.map(row => row.chapterId)
    if (!ids.includes(sourceId) || !ids.includes(targetId)) {
      await client.query('rollback')
      return false
    }
    const siblings = ids.filter(id => id !== sourceId)
    const targetIndex = siblings.indexOf(targetId)
    if (targetIndex < 0) {
      await client.query('rollback')
      return false
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    const orderedIds = [
      ...siblings.slice(0, insertIndex),
      sourceId,
      ...siblings.slice(insertIndex)
    ]
    await reorderChapterVolumeGroup(client, volumeId, orderedIds)
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 获取ordered 章节 ID 列表。
 * @param client - client
 * @param novelId - 小说 ID
 */
async function getOrderedChapterIds(
  client: PoolClient | typeof pool,
  novelId: number
): Promise<number[]> {
  const result = await client.query<{ id: number }>(
    `select c.id
     from chapter c
     join chapter_volume cv on cv.chapter_id = c.id and cv.novel_id = c.novel_id
     join volume v on v.id = cv.volume_id and v.novel_id = c.novel_id
     where c.novel_id = $1
     order by v.sort_order asc, v.id asc, cv.sort_order asc, c.id asc`,
    [novelId]
  )
  return result.rows.map(row => row.id)
}

/** 规范化前文 ID 列表。
 * @param chapterId - 章节 ID
 * @param ids - ID 列表
 * @param orderedIds - ordered ID 列表
 */
function normalizePreviousIds(
  chapterId: number,
  ids: number[],
  orderedIds: number[]
): number[] {
  const currentIndex = orderedIds.indexOf(chapterId)
  if (currentIndex < 0) {
    return []
  }
  const candidates = orderedIds.slice(0, currentIndex)
  const immediatePreviousId = candidates[candidates.length - 1]
  const candidateOrder = new Map<number, number>()
  candidates.forEach((id, index) => candidateOrder.set(id, index))
  const seen = new Set<number>()
  const filtered: Array<{ id: number, order: number }> = []
  for (const id of ids) {
    if (seen.has(id)) {
      continue
    }
    seen.add(id)
    if (id === immediatePreviousId) {
      continue
    }
    const order = candidateOrder.get(id)
    if (order === undefined) {
      continue
    }
    filtered.push({ id, order })
  }
  filtered.sort((left, right) => left.order - right.order)
  return filtered.map(item => item.id)
}

/** 获取前文 章节 Candidates。
 * @param chapterId - 章节 ID
 */
export async function getPreviousChapterCandidates(
  chapterId: string
): Promise<ChapterPreviousCandidate[] | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const chapterResult = await pool.query<{ novelId: number }>(
    'select novel_id as "novelId" from chapter where id = $1',
    [id]
  )
  const chapter = chapterResult.rows[0]
  if (!chapter) {
    return null
  }
  const result = await pool.query<{
    /** ID。 */
    id: number
    /** 标题。 */
    title: string
    /** 分卷。 */
    volume: string
    /** 摘要。 */
    summary: string
  }>(
    `select c.id, c.title, v.title as volume, c.summary
     from chapter c
     join chapter_volume cv on cv.chapter_id = c.id and cv.novel_id = c.novel_id
     join volume v on v.id = cv.volume_id and v.novel_id = c.novel_id
     where c.novel_id = $1
     order by v.sort_order asc, v.id asc, cv.sort_order asc, c.id asc`,
    [chapter.novelId]
  )
  const currentIndex = result.rows.findIndex(row => row.id === id)
  if (currentIndex < 0) {
    return []
  }
  return result.rows.slice(0, currentIndex).map(row => ({
    id: String(row.id),
    title: row.title,
    volume: row.volume,
    summary: row.summary
  }))
}

/** 获取章节关系。
 * @param chapterId - 章节 ID
 */
export async function getChapterRelations(chapterId: string): Promise<ChapterRelations | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const chapterResult = await pool.query<{ novelId: number }>(
    'select novel_id as "novelId" from chapter where id = $1',
    [id]
  )
  const chapter = chapterResult.rows[0]
  if (!chapter) {
    return null
  }
  const [nodes, previous, rules, orderedIds] = await Promise.all([
    pool.query<{ nodeId: number, relation: string, note: string }>(
      `select node_id as "nodeId", relation, note
       from chapter_node_relation
       where chapter_id = $1
       order by created_at asc, node_id asc`,
      [id]
    ),
    pool.query<{ previousChapterId: number }>(
      `select previous_chapter_id as "previousChapterId"
       from chapter_previous
       where chapter_id = $1`,
      [id]
    ),
    pool.query<{ ruleId: number, enabled: boolean }>(
      `select rule_id as "ruleId", enabled
       from chapter_rule_relation
       where chapter_id = $1
       order by created_at asc, rule_id asc`,
      [id]
    ),
    getOrderedChapterIds(pool, chapter.novelId)
  ])
  const previousIds = normalizePreviousIds(
    id,
    previous.rows.map(row => row.previousChapterId),
    orderedIds
  )
  return {
    chapterId: String(id),
    nodeRelations: nodes.rows.map(row => ({
      nodeId: String(row.nodeId),
      relation: row.relation,
      note: row.note
    })),
    previousChapterIds: previousIds.map(String),
    ruleRelations: rules.rows.map(row => ({
      ruleId: String(row.ruleId),
      enabled: row.enabled
    }))
  }
}

/** 替换章节 节点 关系集合。
 * @param client - client
 * @param novelId - 小说 ID
 * @param chapterId - 章节 ID
 * @param items - 条目列表
 */
async function replaceChapterNodeRelations(
  client: PoolClient,
  novelId: number,
  chapterId: number,
  items: ChapterNodeRelation[]
): Promise<void> {
  const parsed = items.map(item => ({
    nodeId: parseDbId(item.nodeId),
    relation: item.relation,
    note: item.note
  }))
  const requestedIds = [
    ...new Set(parsed.map(item => item.nodeId).filter((id): id is number => id !== null))
  ]
  const validIds = new Set<number>()
  if (requestedIds.length) {
    const result = await client.query<{ id: number }>(
      'select id from node where novel_id = $1 and id = any($2::int[])',
      [novelId, requestedIds]
    )
    for (const row of result.rows) {
      validIds.add(row.id)
    }
  }
  const seen = new Set<number>()
  const rows: Array<{ nodeId: number, relation: string, note: string }> = []
  for (const item of parsed) {
    if (item.nodeId === null || !validIds.has(item.nodeId) || seen.has(item.nodeId)) {
      continue
    }
    seen.add(item.nodeId)
    rows.push({
      nodeId: item.nodeId,
      relation: item.relation?.trim() || '关联',
      note: item.note?.trim() ?? ''
    })
  }
  await client.query('delete from chapter_node_relation where chapter_id = $1', [chapterId])
  for (const row of rows) {
    await client.query(
      `insert into chapter_node_relation (novel_id, chapter_id, node_id, relation, note)
       values ($1, $2, $3, $4, $5)`,
      [novelId, chapterId, row.nodeId, row.relation, row.note]
    )
  }
}

/** 替换章节 规则 关系集合。
 * @param client - client
 * @param novelId - 小说 ID
 * @param chapterId - 章节 ID
 * @param items - 条目列表
 */
async function replaceChapterRuleRelations(
  client: PoolClient,
  novelId: number,
  chapterId: number,
  items: Array<{ ruleId: string, enabled?: boolean }>
): Promise<void> {
  const parsed = items.map(item => ({
    ruleId: parseDbId(item.ruleId),
    enabled: item.enabled
  }))
  const requestedIds = [
    ...new Set(parsed.map(item => item.ruleId).filter((id): id is number => id !== null))
  ]
  const defaults = new Map<number, boolean>()
  if (requestedIds.length) {
    const result = await client.query<{ id: number, enabled: boolean }>(
      'select id, enabled from validation_rule where novel_id = $1 and id = any($2::int[])',
      [novelId, requestedIds]
    )
    for (const row of result.rows) {
      defaults.set(row.id, row.enabled)
    }
  }
  const seen = new Set<number>()
  const rows: Array<{ ruleId: number, enabled: boolean }> = []
  for (const item of parsed) {
    if (item.ruleId === null || !defaults.has(item.ruleId) || seen.has(item.ruleId)) {
      continue
    }
    seen.add(item.ruleId)
    rows.push({
      ruleId: item.ruleId,
      enabled: item.enabled ?? defaults.get(item.ruleId)!
    })
  }
  await client.query('delete from chapter_rule_relation where chapter_id = $1', [chapterId])
  for (const row of rows) {
    await client.query(
      `insert into chapter_rule_relation (novel_id, chapter_id, rule_id, enabled)
       values ($1, $2, $3, $4)`,
      [novelId, chapterId, row.ruleId, row.enabled]
    )
  }
}

/** 更新章节关系。
 * @param chapterId - 章节 ID
 * @param patch - 更新内容
 */
export async function updateChapterRelations(
  chapterId: string,
  patch: ChapterRelationsPatch
): Promise<ChapterRelations | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    const chapterResult = await client.query<{ novelId: number }>(
      'select novel_id as "novelId" from chapter where id = $1 for update',
      [id]
    )
    const chapter = chapterResult.rows[0]
    if (!chapter) {
      await client.query('rollback')
      return null
    }
    const novelId = chapter.novelId

    if (patch.nodeRelations !== undefined) {
      await replaceChapterNodeRelations(client, novelId, id, patch.nodeRelations)
    }

    let incomingPreviousIds: number[]
    if (patch.previousChapterIds !== undefined) {
      incomingPreviousIds = patch.previousChapterIds
        .map(value => parseDbId(value))
        .filter((value): value is number => value !== null)
    } else {
      const existing = await client.query<{ id: number }>(
        'select previous_chapter_id as id from chapter_previous where chapter_id = $1',
        [id]
      )
      incomingPreviousIds = existing.rows.map(row => row.id)
    }
    const orderedIds = await getOrderedChapterIds(client, novelId)
    const previousIds = normalizePreviousIds(id, incomingPreviousIds, orderedIds)
    await client.query('delete from chapter_previous where chapter_id = $1', [id])
    for (const previousId of previousIds) {
      await client.query(
        `insert into chapter_previous (novel_id, chapter_id, previous_chapter_id)
         values ($1, $2, $3)`,
        [novelId, id, previousId]
      )
    }

    if (patch.ruleRelations !== undefined) {
      await replaceChapterRuleRelations(client, novelId, id, patch.ruleRelations)
    }

    await client.query('commit')
    return getChapterRelations(chapterId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
