/** 持久化小说、分卷、章节和设定数据。 */
import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, ilike, inArray, ne, sql } from 'drizzle-orm'
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core'
import { db } from '../../database/client.ts'
import {
  approval,
  chapter,
  chapterNodeRelation,
  chapterPrevious,
  chapterRuleRelation,
  chapterVolume,
  goal,
  level,
  node,
  nodeType,
  novel,
  task,
  validationRule,
  volume
} from '../../database/schema.ts'
import { getCachedQuasiStatic, invalidateQuasiStatic } from '../quasiStaticCache.ts'
import { invalidateNovelToolsetCache } from './toolsetRepository.ts'

/** 事务执行器类型。 */
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
/** 数据库查询执行器。 */
type DbExecutor = Pick<typeof db, 'select'>

const NODE_TYPES_CACHE = 'node-types'
const LEVELS_CACHE = 'levels'
const VALIDATION_RULES_CACHE = 'validation-rules'

/** 失效作品维度的准静态数据缓存。 */
function invalidateNovelQuasiStatic(novelId: string): void {
  invalidateQuasiStatic(NODE_TYPES_CACHE, novelId)
  invalidateQuasiStatic(LEVELS_CACHE, novelId)
  invalidateQuasiStatic(VALIDATION_RULES_CACHE, novelId)
  invalidateNovelToolsetCache(novelId)
}

/** 小说 Row的数据结构。 */
interface NovelRecord {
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
interface VolumeRecord {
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
interface ChapterBaseRecord {
  /** ID。 */
  id: number
  /** 项目ID。 */
  novelId: string
  /** 分卷 ID。 */
  volumeId: number
  /** 分卷标题。 */
  volumeTitle: string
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
interface ChapterRecord extends ChapterBaseRecord {
  /** 正文。 */
  content: string
}

/** 层级 Row的数据结构。 */
interface LevelRecord {
  /** ID。 */
  id: number
  /** 项目ID。 */
  novelId: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string | null
  /** 层级。 */
  level: number
}

/** 节点 类型 Row的数据结构。 */
interface NodeTypeRecord {
  /** ID。 */
  id: number
  /** 项目ID。 */
  novelId: string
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
interface NodeRecord {
  /** ID。 */
  id: number
  /** 项目ID。 */
  novelId: string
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
interface ValidationRuleRecord {
  /** ID。 */
  id: number
  /** 项目ID。 */
  novelId: string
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
export interface VolumeInput {
  /** ID。 */
  id: string
  /** 标题。 */
  title: string
  /** 描述。 */
  description?: string | null
  /** 状态。 */
  status: VolumeDto['status']
}

/** 项目 Update 输入的数据结构。 */
export interface NovelUpdateInput {
  /** 标题。 */
  title?: string
  /** 题材。 */
  genre?: NovelDto['genre']
  /** 前情提要。 */
  premise?: string
  /** 状态。 */
  status?: NovelDto['status']
  /** 封面。 */
  cover?: NovelDto['cover']
  /** target字数。 */
  targetWords?: number
  /** 分卷列表。 */
  volumes?: VolumeInput[]
}

/** 层级 输入的数据结构。 */
export interface CreateLevelInput {
  /** 项目ID。 */
  novelId: string
  /** 名称。 */
  name: string
  /** 层级。 */
  level: number
  /** 描述。 */
  description?: string | null
}

/** 节点 类型 Create 输入的数据结构。 */
export interface CreateNodeTypeInput {
  /** 项目ID。 */
  novelId: string
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description?: string | null
  /** 图标。 */
  icon?: NodeTypeDto['icon']
  /** 颜色。 */
  color: NodeTypeDto['color']
  /** 字段列表。 */
  fields?: NodeTypeField[]
  /** 排序值。 */
  sortOrder?: number
}

/** 节点 类型 Update 输入的数据结构。 */
export interface UpdateNodeTypeInput {
  /** 类型。 */
  type?: string
  /** 名称。 */
  name?: string
  /** 描述。 */
  description?: string | null
  /** 图标。 */
  icon?: NodeTypeDto['icon']
  /** 颜色。 */
  color?: NodeTypeDto['color']
  /** 字段列表。 */
  fields?: NodeTypeField[]
  /** 排序值。 */
  sortOrder?: number
  /** 元数据。 */
  meta?: Record<string, unknown>
}

/** 节点 Create 输入的数据结构。 */
export interface CreateNodeInput {
  /** 项目ID。 */
  novelId: string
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
export interface UpdateNodeInput {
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
export interface CreateValidationRuleInput {
  /** 名称。 */
  name: string
  /** 描述。 */
  description?: string
  /** 执行指令。 */
  instruction: string
  /** 严重程度。 */
  severity: ValidationRuleDto['severity']
  /** 是否启用。 */
  enabled?: boolean
}

/** 校验 规则 Update 输入的数据结构。 */
export interface UpdateValidationRuleInput {
  /** 名称。 */
  name?: string
  /** 描述。 */
  description?: string
  /** 执行指令。 */
  instruction?: string
  /** 严重程度。 */
  severity?: ValidationRuleDto['severity']
  /** 是否启用。 */
  enabled?: boolean
}

/** 章节 关系集合 更新内容的数据结构。 */
export interface UpdateChapterRelationsInput {
  /** 节点关联关系。 */
  nodeRelations?: ChapterNodeRelationDto[]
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

const novelSelection = {
  id: novel.id,
  externalId: novel.externalId,
  title: novel.title,
  cover: novel.cover,
  summary: novel.summary,
  genre: novel.genre,
  status: novel.status,
  targetWords: novel.targetWords,
  wordCount: novel.wordCount,
  chapterCount: novel.chapterCount,
  updatedAt: novel.updatedAt
}

const volumeSelection = {
  id: volume.id,
  novelId: volume.novelId,
  title: volume.title,
  description: volume.description,
  status: volume.status,
  sortOrder: volume.sortOrder
}

const chapterBaseSelection = {
  id: chapter.id,
  novelId: novel.externalId,
  volumeId: chapterVolume.volumeId,
  volumeTitle: volume.title,
  title: chapter.title,
  status: chapter.status,
  wordCount: chapter.wordCount,
  updatedAt: chapter.updatedAt,
  summary: chapter.summary,
  sortOrder: chapterVolume.sortOrder
}

const chapterDetailSelection = {
  ...chapterBaseSelection,
  content: chapter.content
}

const nodeSelection = {
  id: node.id,
  novelId: novel.externalId,
  nodeTypeId: node.nodeTypeId,
  levelId: node.levelId,
  name: node.name,
  description: node.description,
  data: node.data,
  meta: node.meta
}

const nodeTypeSelection = {
  id: nodeType.id,
  novelId: novel.externalId,
  type: nodeType.type,
  name: nodeType.name,
  description: nodeType.description,
  icon: nodeType.icon,
  color: nodeType.color,
  fields: nodeType.fields,
  sortOrder: nodeType.sortOrder,
  meta: nodeType.meta
}

const levelSelection = {
  id: level.id,
  novelId: novel.externalId,
  name: level.name,
  description: level.description,
  level: level.level
}

const ruleSelection = {
  id: validationRule.id,
  novelId: novel.externalId,
  name: validationRule.name,
  description: validationRule.description,
  instruction: validationRule.instruction,
  severity: validationRule.severity,
  enabled: validationRule.enabled,
  updatedAt: validationRule.updatedAt
}

const DEFAULT_NODE_TYPES: Array<{
  /** 类型。 */
  type: string
  /** 名称。 */
  name: string
  /** 描述。 */
  description: string
  /** 图标。 */
  icon: NodeTypeDto['icon']
  /** 颜色。 */
  color: NodeTypeDto['color']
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

/** 将数据库时间值转换为 ISO 8601 字符串。
 * @param value - 时间值
 */
function toIsoString(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return new Date(0).toISOString()
  }
  return date.toISOString()
}

/** 提取 PostgreSQL 错误码。
 * @param error - 错误信息
 */
function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error
  for (let depth = 0; depth < 5 && typeof current === 'object' && current !== null; depth += 1) {
    if ('code' in current && typeof (current as { code?: unknown }).code === 'string') {
      return (current as { code: string }).code
    }
    current = 'cause' in current ? (current as { cause?: unknown }).cause : undefined
  }
  return undefined
}

/** 判断是否为unique Violation。
 * @param error - 错误信息
 */
function isUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === '23505'
}

/** 处理lock Groups。
 * @param tx - 事务
 * @param keys - 键列表
 */
async function lockGroups(tx: DbTransaction, keys: string[]): Promise<void> {
  const unique = [...new Set(keys)].sort()
  for (const key of unique) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key})::bigint)`)
  }
}

/** 转换为分卷。
 * @param row - 数据库记录
 */
function toVolume(row: VolumeRecord): VolumeDto {
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    status: row.status as VolumeDto['status'],
    sortOrder: row.sortOrder
  }
}

/** 转换为小说。
 * @param row - 数据库记录
 * @param volumes - 分卷列表
 */
function toNovel(row: NovelRecord, volumes: VolumeDto[]): NovelDto {
  return {
    id: row.externalId,
    title: row.title,
    genre: row.genre ?? '',
    premise: row.summary ?? '',
    status: row.status as NovelDto['status'],
    cover: row.cover as NovelDto['cover'],
    targetWords: row.targetWords,
    wordCount: row.wordCount,
    chapterCount: row.chapterCount,
    updatedAt: toIsoString(row.updatedAt),
    volumes: [...volumes].sort((a, b) => a.sortOrder - b.sortOrder)
  }
}

/** 转换为章节 摘要。
 * @param row - 数据库记录
 */
function toChapterSummary(row: ChapterBaseRecord): ChapterSummaryDto {
  return {
    id: String(row.id),
    novelId: row.novelId,
    volumeId: String(row.volumeId),
    volumeTitle: row.volumeTitle,
    title: row.title,
    status: row.status as ChapterSummaryDto['status'],
    wordCount: row.wordCount,
    updatedAt: toIsoString(row.updatedAt),
    summary: row.summary,
    sortOrder: row.sortOrder
  }
}

/** 转换为章节。
 * @param row - 数据库记录
 */
function toChapter(row: ChapterRecord): ChapterDto {
  return {
    ...toChapterSummary(row),
    content: row.content
  }
}

/** 转换为层级。
 * @param row - 数据库记录
 */
function toLevel(row: LevelRecord): LevelDto {
  return {
    id: String(row.id),
    novelId: row.novelId,
    name: row.name,
    description: row.description,
    level: row.level
  }
}

/** 转换为节点类型。
 * @param row - 数据库记录
 */
function toNodeType(row: NodeTypeRecord): NodeTypeDto {
  return {
    id: String(row.id),
    novelId: row.novelId,
    type: row.type,
    name: row.name,
    description: row.description,
    icon: (row.icon ?? 'i-lucide-shapes') as NodeTypeDto['icon'],
    color: (row.color ?? 'primary') as NodeTypeDto['color'],
    fields: Array.isArray(row.fields) ? row.fields : [],
    sortOrder: row.sortOrder,
    meta: row.meta ?? {}
  }
}

/** 转换为节点。
 * @param row - 数据库记录
 */
function toNode(row: NodeRecord): CanonNodeDto {
  return {
    id: String(row.id),
    novelId: row.novelId,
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
function toValidationRule(row: ValidationRuleRecord): ValidationRuleDto {
  return {
    id: String(row.id),
    novelId: row.novelId,
    name: row.name,
    description: row.description,
    instruction: row.instruction,
    severity: row.severity as ValidationRuleDto['severity'],
    enabled: row.enabled,
    updatedAt: toIsoString(row.updatedAt)
  }
}

/** 处理分卷列表 For 小说列表。
 * @param novelIds - 小说 ID 列表
 */
async function volumesForNovels(novelIds: number[]): Promise<Map<number, VolumeDto[]>> {
  const map = new Map<number, VolumeDto[]>()
  if (!novelIds.length) {
    return map
  }
  const rows = await db.select(volumeSelection).from(volume)
    .where(inArray(volume.novelId, novelIds))
    .orderBy(asc(volume.novelId), asc(volume.sortOrder), asc(volume.id))
  for (const row of rows) {
    const list = map.get(row.novelId) ?? []
    list.push(toVolume(row))
    map.set(row.novelId, list)
  }
  return map
}

/** 列出项目列表。 */
export async function listNovels(): Promise<NovelDto[]> {
  const rows = await db.select(novelSelection).from(novel)
    .orderBy(desc(novel.createdAt), asc(novel.id))
  const volumes = await volumesForNovels(rows.map(row => row.id))
  return rows.map(row => toNovel(row, volumes.get(row.id) ?? []))
}

/** 获取项目。
 * @param novelId - 项目 ID
 */
export async function getNovel(novelId: string): Promise<NovelDto | null> {
  const [row] = await db.select(novelSelection).from(novel)
    .where(eq(novel.externalId, novelId))
    .limit(1)
  if (!row) {
    return null
  }
  const volumes = await db.select(volumeSelection).from(volume)
    .where(eq(volume.novelId, row.id))
    .orderBy(asc(volume.sortOrder), asc(volume.id))
  return toNovel(row, volumes.map(toVolume))
}

/** 处理项目 Exists。
 * @param novelId - 项目 ID
 */
export async function novelExists(novelId: string): Promise<boolean> {
  const [row] = await db.select({ id: novel.id }).from(novel)
    .where(eq(novel.externalId, novelId))
    .limit(1)
  return Boolean(row)
}

/** 获取节点 统计。 */
export async function getNodeStats(): Promise<{ nodeCount: number, nodeNovelCount: number }> {
  const [row] = await db.select({
    nodeCount: sql<number>`count(*)::int`,
    nodeNovelCount: sql<number>`count(distinct ${node.novelId})::int`
  }).from(node)
  return {
    nodeCount: row?.nodeCount ?? 0,
    nodeNovelCount: row?.nodeNovelCount ?? 0
  }
}

/** 创建项目。
 * @param input - 输入
 */
export async function createNovel(input: {
  /** 标题。 */
  title: string
  /** 题材。 */
  genre: NovelDto['genre']
  /** 前情提要。 */
  premise: string
  /** target字数。 */
  targetWords: number
}): Promise<NovelDto> {
  const externalId = await db.transaction(async (tx) => {
    const [countRow] = await tx.select({ count: sql<number>`count(*)::int` }).from(novel)
    const cover = NOVEL_COVERS[(countRow?.count ?? 0) % NOVEL_COVERS.length] ?? 'amber'
    const baseExternalId = `p-${Date.now()}`
    let nextExternalId = baseExternalId
    let suffix = 1
    while (true) {
      const [existing] = await tx.select({ id: novel.id }).from(novel)
        .where(eq(novel.externalId, nextExternalId))
        .limit(1)
      if (!existing) {
        break
      }
      nextExternalId = `${baseExternalId}-${suffix}`
      suffix += 1
    }

    const [inserted] = await tx.insert(novel).values({
      externalId: nextExternalId,
      title: input.title.trim(),
      cover,
      summary: input.premise.trim(),
      genre: input.genre,
      status: 'draft',
      targetWords: Math.max(0, Math.trunc(input.targetWords)),
      wordCount: 0,
      chapterCount: 0
    }).returning({ id: novel.id })
    const novelId = inserted!.id

    await tx.insert(volume).values({
      novelId,
      title: '未命名',
      description: null,
      status: 'planned',
      sortOrder: SORT_ORDER_STEP
    })

    let nodeTypeSortOrder = SORT_ORDER_STEP
    for (const seed of DEFAULT_NODE_TYPES) {
      await tx.insert(nodeType).values({
        novelId,
        type: seed.type,
        name: seed.name,
        description: seed.description,
        icon: seed.icon,
        color: seed.color,
        fields: seed.fields,
        sortOrder: nodeTypeSortOrder,
        meta: {}
      })
      nodeTypeSortOrder += SORT_ORDER_STEP
    }

    await tx.insert(level).values(DEFAULT_LEVELS.map(item => ({
      novelId,
      name: item.name,
      description: item.description,
      level: item.level
    })))

    return nextExternalId
  })

  const novelRow = await getNovel(externalId)
  if (!novelRow) {
    throw new Error('小说创建失败')
  }
  return novelRow
}

/** 同步项目 分卷列表。
 * @param client - client
 * @param novelId - 小说 ID
 * @param volumes - 分卷列表
 */
async function syncNovelVolumes(
  tx: DbTransaction,
  novelId: number,
  volumes: VolumeInput[]
): Promise<void> {
  const current = await tx.select(volumeSelection).from(volume)
    .where(eq(volume.novelId, novelId))
    .orderBy(asc(volume.sortOrder), asc(volume.id))
  const currentById = new Map(current.map(row => [String(row.id), row]))
  const inputIds = new Set<string>()
  const inputTitles = new Set<string>()

  for (const volumeInput of volumes) {
    if (inputIds.has(volumeInput.id)) {
      throw createError({ statusCode: 400, message: '卷 id 重复' })
    }
    if (inputTitles.has(volumeInput.title)) {
      throw createError({ statusCode: 409, message: `卷名称「${volumeInput.title}」已存在` })
    }
    inputIds.add(volumeInput.id)
    inputTitles.add(volumeInput.title)
  }

  for (const row of current) {
    if (inputIds.has(String(row.id))) {
      continue
    }
    const [hasChapters] = await tx.select({ chapterId: chapterVolume.chapterId })
      .from(chapterVolume)
      .where(eq(chapterVolume.volumeId, row.id))
      .limit(1)
    if (hasChapters) {
      throw createError({ statusCode: 409, message: `卷「${row.title}」仍有章节，无法删除` })
    }
  }

  const idsToDelete = current
    .filter(row => !inputIds.has(String(row.id)))
    .map(row => row.id)
  if (idsToDelete.length) {
    await tx.delete(volume).where(and(
      eq(volume.novelId, novelId),
      inArray(volume.id, idsToDelete)
    ))
  }

  for (const volumeInput of volumes) {
    const existing = currentById.get(volumeInput.id)
    if (existing && existing.title !== volumeInput.title) {
      const temporaryTitle = `__renaming_${existing.id}_${randomUUID().slice(0, 8)}`
      await tx.update(volume).set({ title: temporaryTitle }).where(and(
        eq(volume.id, existing.id),
        eq(volume.novelId, novelId)
      ))
    }
  }

  const nextOrder = nextSortOrder(current.map(row => ({ sortOrder: row.sortOrder })))
  let insertionOrder = nextOrder
  for (const volumeInput of volumes) {
    const description = typeof volumeInput.description === 'string' ? volumeInput.description.trim() || null : null
    const existing = currentById.get(volumeInput.id)
    if (existing) {
      await tx.update(volume).set({
        title: volumeInput.title,
        description,
        status: volumeInput.status,
        updatedAt: sql`now()`
      }).where(and(
        eq(volume.id, existing.id),
        eq(volume.novelId, novelId)
      ))
      continue
    }
    await tx.insert(volume).values({
      novelId,
      title: volumeInput.title,
      description,
      status: volumeInput.status,
      sortOrder: insertionOrder
    })
    insertionOrder += SORT_ORDER_STEP
  }
}

/** 更新项目。
 * @param novelId - 项目 ID
 * @param input - 输入
 */
export async function updateNovel(
  novelId: string,
  input: NovelUpdateInput
): Promise<NovelDto | null> {
  const updated = await db.transaction(async (tx) => {
    const [found] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.externalId, novelId))
    if (!found) {
      return false
    }
    const novelDbId = found.id
    await lockGroups(tx, [`volume:${novelDbId}`])
    const [locked] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.id, novelDbId))
      .for('update')
    if (!locked) {
      return false
    }

    if (input.volumes !== undefined) {
      await syncNovelVolumes(tx, novelDbId, input.volumes)
    }

    const updates: PgUpdateSetSource<typeof novel> = {
      updatedAt: sql`now()`
    }
    if (input.title !== undefined) {
      updates.title = input.title.trim()
    }
    if (input.genre !== undefined) {
      updates.genre = input.genre
    }
    if (input.premise !== undefined) {
      updates.summary = input.premise.trim()
    }
    if (input.status !== undefined) {
      updates.status = input.status
    }
    if (input.cover !== undefined) {
      updates.cover = input.cover
    }
    if (input.targetWords !== undefined) {
      updates.targetWords = Math.max(0, Math.trunc(input.targetWords))
    }
    await tx.update(novel).set(updates).where(eq(novel.id, novelDbId))
    return true
  })
  if (!updated) {
    return null
  }
  return getNovel(novelId)
}

/** 删除作品及其全部关联数据。
 * @param novelId - 作品 ID
 */
export async function deleteNovel(novelId: string): Promise<boolean> {
  const deleted = await db.transaction(async (tx) => {
    const [found] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.externalId, novelId))
      .for('update')
    if (!found) {
      return false
    }
    // task→goal 为 RESTRICT；先删任务，避免作品级联删除时触发约束。
    await tx.delete(task).where(eq(task.novelId, found.id))
    // chapter_volume→volume 与 node→node_type/level 为 RESTRICT；先删子表。
    await tx.delete(chapterVolume).where(eq(chapterVolume.novelId, found.id))
    await tx.delete(node).where(eq(node.novelId, found.id))
    const rows = await tx.delete(novel).where(eq(novel.id, found.id))
      .returning({ id: novel.id })
    return rows.length > 0
  })
  if (deleted) {
    invalidateNovelQuasiStatic(novelId)
  }
  return deleted
}

/** 处理reorder 分卷 Group。
 * @param tx - 事务
 * @param novelId - 小说 ID
 * @param orderedIds - ordered ID 列表
 */
async function reorderVolumeGroup(
  tx: DbTransaction,
  novelId: number,
  orderedIds: number[]
): Promise<void> {
  if (!orderedIds.length) {
    return
  }
  const [currentMax] = await tx.select({
    max: sql<number>`coalesce(max(${volume.sortOrder}), 0)::int`
  }).from(volume).where(eq(volume.novelId, novelId))
  const maxCurrent = currentMax?.max ?? 0
  const finalOrders = orderedIds.map((_, index) => (index + 1) * SORT_ORDER_STEP)
  const maxFinal = finalOrders[finalOrders.length - 1] ?? 0
  const base = Math.max(maxCurrent, maxFinal) + SORT_ORDER_STEP
  const temporaryOrders = orderedIds.map((_, index) => base + (index + 1) * SORT_ORDER_STEP)
  for (const [index, id] of orderedIds.entries()) {
    await tx.update(volume).set({ sortOrder: temporaryOrders[index]! }).where(and(
      eq(volume.novelId, novelId),
      eq(volume.id, id)
    ))
  }
  for (const [index, id] of orderedIds.entries()) {
    await tx.update(volume).set({
      sortOrder: finalOrders[index]!,
      updatedAt: sql`now()`
    }).where(and(
      eq(volume.novelId, novelId),
      eq(volume.id, id)
    ))
  }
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
  return db.transaction(async (tx) => {
    const rows = await tx.select({ id: volume.id, novelId: volume.novelId }).from(volume)
      .where(inArray(volume.id, [sourceId, targetId]))
    const source = rows.find(row => row.id === sourceId)
    const target = rows.find(row => row.id === targetId)
    if (!source || !target || source.novelId !== target.novelId) {
      return false
    }
    const novelId = source.novelId
    await lockGroups(tx, [`volume:${novelId}`])
    const allVolumes = await tx.select({ id: volume.id }).from(volume)
      .where(eq(volume.novelId, novelId))
      .orderBy(asc(volume.sortOrder), asc(volume.id))
    const siblings = allVolumes.map(row => row.id).filter(id => id !== sourceId)
    const targetIndex = siblings.indexOf(targetId)
    if (targetIndex < 0) {
      return false
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    const orderedIds = [
      ...siblings.slice(0, insertIndex),
      sourceId,
      ...siblings.slice(insertIndex)
    ]
    await reorderVolumeGroup(tx, novelId, orderedIds)
    await tx.update(novel).set({ updatedAt: sql`now()` }).where(eq(novel.id, novelId))
    return true
  })
}

/** 迁移分卷 章节列表。
 * @param fromVolumeId - from 分卷 ID
 * @param toVolumeId - to 分卷 ID
 */
export async function migrateVolumeChapters(fromVolumeId: string, toVolumeId: string): Promise<number> {
  const fromId = parseDbId(fromVolumeId)
  const toId = parseDbId(toVolumeId)
  if (fromId !== null && toId !== null && fromId === toId) {
    throw createError({ statusCode: 400, message: '目标卷不能与当前卷相同' })
  }
  return db.transaction(async (tx) => {
    const [source] = fromId === null
      ? []
      : await tx.select({ id: volume.id, novelId: volume.novelId }).from(volume)
          .where(eq(volume.id, fromId))
    if (!source) {
      throw createError({ statusCode: 404, message: '卷不存在' })
    }
    const [target] = toId === null
      ? []
      : await tx.select({ id: volume.id, novelId: volume.novelId }).from(volume)
          .where(eq(volume.id, toId))
    if (!target || target.novelId !== source.novelId) {
      throw createError({ statusCode: 400, message: '目标卷不存在或不属于同一部小说' })
    }

    await lockGroups(tx, [`chapter_volume:${source.id}`, `chapter_volume:${target.id}`])
    const sourceChapters = await tx.select({ chapterId: chapterVolume.chapterId })
      .from(chapterVolume)
      .where(eq(chapterVolume.volumeId, source.id))
      .orderBy(asc(chapterVolume.sortOrder), asc(chapterVolume.chapterId))
    if (!sourceChapters.length) {
      return 0
    }
    const [targetMax] = await tx.select({
      max: sql<number>`coalesce(max(${chapterVolume.sortOrder}), 0)::int`
    }).from(chapterVolume).where(eq(chapterVolume.volumeId, target.id))
    let nextOrder = (targetMax?.max ?? 0) + SORT_ORDER_STEP
    for (const row of sourceChapters) {
      await tx.update(chapterVolume).set({
        volumeId: target.id,
        sortOrder: nextOrder
      }).where(and(
        eq(chapterVolume.chapterId, row.chapterId),
        eq(chapterVolume.volumeId, source.id)
      ))
      nextOrder += SORT_ORDER_STEP
    }
    return sourceChapters.length
  })
}

/** 列出层级列表。
 * @param novelId - 项目 ID
 */
export async function listLevels(novelId: string): Promise<LevelDto[]> {
  return getCachedQuasiStatic(LEVELS_CACHE, novelId, async () => {
    const rows = await db.select(levelSelection).from(level)
      .innerJoin(novel, eq(novel.id, level.novelId))
      .where(eq(novel.externalId, novelId))
      .orderBy(asc(level.level), asc(level.id))
    return rows.map(toLevel)
  })
}

/** 获取层级。
 * @param levelId - 层级 ID
 */
export async function getLevel(levelId: string): Promise<LevelDto | null> {
  const id = parseDbId(levelId)
  if (id === null) {
    return null
  }
  const [row] = await db.select(levelSelection).from(level)
    .innerJoin(novel, eq(novel.id, level.novelId))
    .where(eq(level.id, id))
    .limit(1)
  return row ? toLevel(row) : null
}

/** 创建层级。
 * @param input - 输入
 */
export async function createLevel(input: CreateLevelInput): Promise<LevelDto> {
  try {
    const created = await db.transaction(async (tx) => {
      const [novelRow] = await tx.select({ id: novel.id }).from(novel)
        .where(eq(novel.externalId, input.novelId))
      if (!novelRow) {
        throw createError({ statusCode: 404, message: '小说不存在' })
      }
      await lockGroups(tx, [`level:${novelRow.id}`])
      const [existing] = await tx.select({ id: level.id }).from(level)
        .where(and(eq(level.novelId, novelRow.id), eq(level.level, input.level)))
        .limit(1)
      if (existing) {
        throw createError({ statusCode: 409, message: '同一部小说下层级已存在' })
      }
      const [row] = await tx.insert(level).values({
        novelId: novelRow.id,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        level: input.level
      }).returning({
        id: level.id,
        name: level.name,
        description: level.description,
        level: level.level
      })
      return {
        id: String(row!.id),
        novelId: input.novelId,
        name: row!.name,
        description: row!.description,
        level: row!.level
      }
    })
    invalidateQuasiStatic(LEVELS_CACHE, input.novelId)
    return created
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, message: '同一部小说下层级已存在' })
    }
    throw error
  }
}

/** 更新层级。
 * @param levelId - 层级 ID
 * @param patch - 更新内容
 */
export async function updateLevel(
  levelId: string,
  patch: Partial<Pick<LevelDto, 'name' | 'description' | 'level'>>
): Promise<LevelDto | null> {
  const id = parseDbId(levelId)
  if (id === null) {
    return null
  }
  try {
    const updated = await db.transaction(async (tx) => {
      const [found] = await tx.select({ id: level.id, novelId: level.novelId }).from(level)
        .where(eq(level.id, id))
      if (!found) {
        return null
      }
      const novelId = found.novelId
      await lockGroups(tx, [`level:${novelId}`])
      const [current] = await tx.select({
        ...levelSelection,
        novelDbId: level.novelId
      }).from(level)
        .innerJoin(novel, eq(novel.id, level.novelId))
        .where(eq(level.id, id))
        .for('update', { of: level })
      if (!current) {
        return null
      }
      if (patch.level !== undefined && patch.level !== current.level) {
        const [existing] = await tx.select({ id: level.id }).from(level)
          .where(and(
            eq(level.novelId, novelId),
            eq(level.level, patch.level),
            ne(level.id, id)
          ))
          .limit(1)
        if (existing) {
          throw createError({ statusCode: 409, message: '同一部小说下层级已存在' })
        }
      }
      const updates: PgUpdateSetSource<typeof level> = {
        updatedAt: sql`now()`
      }
      if (patch.name !== undefined) {
        updates.name = patch.name.trim()
      }
      if (patch.level !== undefined) {
        updates.level = patch.level
      }
      if (patch.description !== undefined) {
        updates.description = patch.description?.trim() || null
      }
      const [row] = await tx.update(level).set(updates).where(eq(level.id, id))
        .returning({
          id: level.id,
          name: level.name,
          description: level.description,
          level: level.level
        })
      return {
        id: String(row!.id),
        novelId: current.novelId,
        name: row!.name,
        description: row!.description,
        level: row!.level
      }
    })
    if (updated) {
      invalidateQuasiStatic(LEVELS_CACHE, updated.novelId)
    }
    return updated
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, message: '同一部小说下层级已存在' })
    }
    throw error
  }
}

/** 删除层级。
 * @param levelId - 层级 ID
 */
export async function deleteLevel(
  levelId: string
): Promise<{ level: LevelDto, removedNodes: number } | null> {
  const id = parseDbId(levelId)
  if (id === null) {
    return null
  }
  const deleted = await db.transaction(async (tx) => {
    const [found] = await tx.select({ novelId: level.novelId }).from(level)
      .where(eq(level.id, id))
    if (!found) {
      return null
    }
    const novelId = found.novelId
    await lockGroups(tx, [`level:${novelId}`])
    const [current] = await tx.select(levelSelection).from(level)
      .innerJoin(novel, eq(novel.id, level.novelId))
      .where(eq(level.id, id))
      .for('update', { of: level })
    if (!current) {
      return null
    }
    const removed = await tx.delete(node).where(and(
      eq(node.novelId, novelId),
      eq(node.levelId, id)
    )).returning({ id: node.id })
    await tx.delete(level).where(eq(level.id, id))
    return {
      level: toLevel(current),
      removedNodes: removed.length
    }
  })
  if (deleted) {
    invalidateQuasiStatic(LEVELS_CACHE, deleted.level.novelId)
  }
  return deleted
}

/** 迁移层级 节点列表。
 * @param fromLevelId - from 层级 ID
 * @param toLevelId - to 层级 ID
 */
export async function migrateLevelNodes(fromLevelId: string, toLevelId: string): Promise<number> {
  const fromId = parseDbId(fromLevelId)
  const toId = parseDbId(toLevelId)
  if (fromId !== null && toId !== null && fromId === toId) {
    throw createError({ statusCode: 400, message: '目标层级不能与当前层级相同' })
  }
  return db.transaction(async (tx) => {
    const [source] = fromId === null
      ? []
      : await tx.select({ id: level.id, novelId: level.novelId }).from(level)
          .where(eq(level.id, fromId))
    const [target] = toId === null
      ? []
      : await tx.select({ id: level.id, novelId: level.novelId }).from(level)
          .where(eq(level.id, toId))
    if (!source || !target || source.novelId !== target.novelId) {
      throw createError({ statusCode: 400, message: '层级不存在或不属于同一部小说' })
    }
    await lockGroups(tx, [`level:${source.novelId}`])
    const migrated = await tx.update(node).set({
      levelId: target.id,
      updatedAt: sql`now()`
    }).where(and(
      eq(node.novelId, source.novelId),
      eq(node.levelId, source.id)
    )).returning({ id: node.id })
    return migrated.length
  })
}

/** 列出节点类型列表。
 * @param novelId - 项目 ID
 */
export async function listNodeTypes(novelId: string): Promise<NodeTypeDto[]> {
  return getCachedQuasiStatic(NODE_TYPES_CACHE, novelId, async () => {
    const rows = await db.select(nodeTypeSelection).from(nodeType)
      .innerJoin(novel, eq(novel.id, nodeType.novelId))
      .where(eq(novel.externalId, novelId))
      .orderBy(asc(nodeType.sortOrder), asc(nodeType.id))
    return rows.map(toNodeType)
  })
}

/** 处理reorder 节点 类型 Group。
 * @param tx - 事务
 * @param novelId - 小说 ID
 * @param orderedIds - ordered ID 列表
 */
async function reorderNodeTypeGroup(
  tx: DbTransaction,
  novelId: number,
  orderedIds: number[]
): Promise<void> {
  if (!orderedIds.length) {
    return
  }
  const [currentMax] = await tx.select({
    max: sql<number>`coalesce(max(${nodeType.sortOrder}), 0)::int`
  }).from(nodeType).where(eq(nodeType.novelId, novelId))
  const maxCurrent = currentMax?.max ?? 0
  const finalOrders = orderedIds.map((_, index) => (index + 1) * SORT_ORDER_STEP)
  const maxFinal = finalOrders[finalOrders.length - 1] ?? 0
  const base = Math.max(maxCurrent, maxFinal) + SORT_ORDER_STEP
  const temporaryOrders = orderedIds.map((_, index) => base + (index + 1) * SORT_ORDER_STEP)
  for (const [index, id] of orderedIds.entries()) {
    await tx.update(nodeType).set({ sortOrder: temporaryOrders[index]! }).where(and(
      eq(nodeType.novelId, novelId),
      eq(nodeType.id, id)
    ))
  }
  for (const [index, id] of orderedIds.entries()) {
    await tx.update(nodeType).set({
      sortOrder: finalOrders[index]!,
      updatedAt: sql`now()`
    }).where(and(
      eq(nodeType.novelId, novelId),
      eq(nodeType.id, id)
    ))
  }
}

/** 创建节点类型。
 * @param input - 输入
 */
export async function createNodeType(input: CreateNodeTypeInput): Promise<NodeTypeDto> {
  try {
    const created = await db.transaction(async (tx) => {
      const [novelRow] = await tx.select({ id: novel.id }).from(novel)
        .where(eq(novel.externalId, input.novelId))
      if (!novelRow) {
        throw createError({ statusCode: 404, message: '小说不存在' })
      }
      const novelId = novelRow.id
      await lockGroups(tx, [`node_type:${novelId}`])
      const [duplicate] = await tx.select({ id: nodeType.id }).from(nodeType)
        .where(and(eq(nodeType.novelId, novelId), eq(nodeType.type, input.type)))
        .limit(1)
      if (duplicate) {
        throw createError({ statusCode: 409, message: '同一部小说下 type 已存在' })
      }

      const existingRows = await tx.select({
        id: nodeType.id,
        sortOrder: nodeType.sortOrder
      }).from(nodeType)
        .where(eq(nodeType.novelId, novelId))
        .orderBy(asc(nodeType.sortOrder), asc(nodeType.id))
      const maxExisting = existingRows.reduce((max, row) => Math.max(max, row.sortOrder), 0)
      let requestedSortOrder = input.sortOrder
      let insertPosition = -1
      if (requestedSortOrder !== undefined) {
        const [conflict] = await tx.select({ id: nodeType.id }).from(nodeType)
          .where(and(
            eq(nodeType.novelId, novelId),
            eq(nodeType.sortOrder, requestedSortOrder)
          ))
          .limit(1)
        if (conflict) {
          insertPosition = existingRows.findIndex(row => row.sortOrder >= requestedSortOrder!)
          if (insertPosition < 0) {
            insertPosition = existingRows.length
          }
          requestedSortOrder = maxExisting + SORT_ORDER_STEP
        }
      } else {
        requestedSortOrder = maxExisting + SORT_ORDER_STEP
      }

      const [row] = await tx.insert(nodeType).values({
        novelId,
        type: input.type,
        name: input.name.trim(),
        description: input.description ?? null,
        icon: input.icon ?? 'i-lucide-shapes',
        color: input.color,
        fields: input.fields ?? [],
        sortOrder: requestedSortOrder,
        meta: {}
      }).returning({
        id: nodeType.id,
        type: nodeType.type,
        name: nodeType.name,
        description: nodeType.description,
        icon: nodeType.icon,
        color: nodeType.color,
        fields: nodeType.fields,
        sortOrder: nodeType.sortOrder,
        meta: nodeType.meta
      })
      if (insertPosition >= 0) {
        const existingIds = existingRows.map(item => item.id)
        const orderedIds = [
          ...existingIds.slice(0, insertPosition),
          row!.id,
          ...existingIds.slice(insertPosition)
        ]
        await reorderNodeTypeGroup(tx, novelId, orderedIds)
      }
      const [finalRow] = await tx.select(nodeTypeSelection).from(nodeType)
        .innerJoin(novel, eq(novel.id, nodeType.novelId))
        .where(eq(nodeType.id, row!.id))
        .limit(1)
      return toNodeType(finalRow ?? { ...row!, novelId: input.novelId })
    })
    invalidateQuasiStatic(NODE_TYPES_CACHE, input.novelId)
    return created
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, message: '同一部小说下 type 已存在' })
    }
    throw error
  }
}

/** 更新节点类型。
 * @param typeId - 类型 ID
 * @param patch - 更新内容
 */
export async function updateNodeType(
  typeId: string,
  patch: UpdateNodeTypeInput
): Promise<boolean> {
  const id = parseDbId(typeId)
  if (id === null) {
    return false
  }
  try {
    const updatedNovelId = await db.transaction(async (tx) => {
      const [found] = await tx.select({
        novelId: nodeType.novelId,
        novelExternalId: novel.externalId
      }).from(nodeType)
        .innerJoin(novel, eq(novel.id, nodeType.novelId))
        .where(eq(nodeType.id, id))
      if (!found) {
        return null
      }
      const novelId = found.novelId
      await lockGroups(tx, [`node_type:${novelId}`])
      const [current] = await tx.select({
        id: nodeType.id,
        type: nodeType.type,
        sortOrder: nodeType.sortOrder
      }).from(nodeType)
        .where(and(eq(nodeType.id, id), eq(nodeType.novelId, novelId)))
        .for('update')
      if (!current) {
        return null
      }

      if (patch.type !== undefined && patch.type !== current.type) {
        const [duplicate] = await tx.select({ id: nodeType.id }).from(nodeType)
          .where(and(
            eq(nodeType.novelId, novelId),
            eq(nodeType.type, patch.type),
            ne(nodeType.id, id)
          ))
          .limit(1)
        if (duplicate) {
          throw createError({ statusCode: 409, message: '同一部小说下 type 已存在' })
        }
      }

      const updates: PgUpdateSetSource<typeof nodeType> = {
        updatedAt: sql`now()`
      }
      if (patch.type !== undefined) {
        updates.type = patch.type
      }
      if (patch.name !== undefined) {
        updates.name = patch.name.trim()
      }
      if (patch.description !== undefined) {
        updates.description = patch.description
      }
      if (patch.icon !== undefined) {
        updates.icon = patch.icon
      }
      if (patch.color !== undefined) {
        updates.color = patch.color
      }
      if (patch.fields !== undefined) {
        updates.fields = patch.fields
      }
      if (patch.meta !== undefined) {
        updates.meta = patch.meta
      }

      let needsReorder = false
      let orderedIds: number[] = []
      if (patch.sortOrder !== undefined && patch.sortOrder !== current.sortOrder) {
        const [conflict] = await tx.select({ id: nodeType.id }).from(nodeType)
          .where(and(
            eq(nodeType.novelId, novelId),
            eq(nodeType.sortOrder, patch.sortOrder),
            ne(nodeType.id, id)
          ))
          .limit(1)
        if (conflict) {
          const allTypes = await tx.select({
            id: nodeType.id,
            sortOrder: nodeType.sortOrder
          }).from(nodeType)
            .where(eq(nodeType.novelId, novelId))
            .orderBy(asc(nodeType.sortOrder), asc(nodeType.id))
          const siblingIds = allTypes.filter(row => row.id !== id).map(row => row.id)
          const siblingSortOrders = new Map(allTypes.map(row => [row.id, row.sortOrder]))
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
          updates.sortOrder = patch.sortOrder
        }
      } else if (patch.sortOrder !== undefined) {
        updates.sortOrder = patch.sortOrder
      }

      await tx.update(nodeType).set(updates).where(eq(nodeType.id, id))
      if (needsReorder) {
        await reorderNodeTypeGroup(tx, novelId, orderedIds)
      }
      return found.novelExternalId
    })
    if (updatedNovelId) {
      invalidateQuasiStatic(NODE_TYPES_CACHE, updatedNovelId)
    }
    return updatedNovelId !== null
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw createError({ statusCode: 409, message: '同一部小说下 type 已存在' })
    }
    throw error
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
  try {
    const deletedNovelId = await db.transaction(async (tx) => {
      const [found] = await tx.select({
        novelId: nodeType.novelId,
        novelExternalId: novel.externalId
      }).from(nodeType)
        .innerJoin(novel, eq(novel.id, nodeType.novelId))
        .where(eq(nodeType.id, id))
      if (!found) {
        return null
      }
      const novelId = found.novelId
      await lockGroups(tx, [`node_type:${novelId}`])
      const [current] = await tx.select({ id: nodeType.id }).from(nodeType)
        .where(and(eq(nodeType.id, id), eq(nodeType.novelId, novelId)))
        .for('update')
      if (!current) {
        return null
      }
      const [inUse] = await tx.select({ id: node.id }).from(node)
        .where(eq(node.nodeTypeId, id))
        .limit(1)
      if (inUse) {
        return null
      }
      await tx.delete(nodeType).where(eq(nodeType.id, id))
      return found.novelExternalId
    })
    if (deletedNovelId) {
      invalidateQuasiStatic(NODE_TYPES_CACHE, deletedNovelId)
    }
    return deletedNovelId !== null
  } catch (error) {
    if (pgErrorCode(error) === '23503') {
      return false
    }
    throw error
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
  const movedNovelId = await db.transaction(async (tx) => {
    const rows = await tx.select({
      id: nodeType.id,
      novelId: nodeType.novelId,
      novelExternalId: novel.externalId
    }).from(nodeType)
      .innerJoin(novel, eq(novel.id, nodeType.novelId))
      .where(inArray(nodeType.id, [sourceId, targetId]))
    const source = rows.find(row => row.id === sourceId)
    const target = rows.find(row => row.id === targetId)
    if (!source || !target || source.novelId !== target.novelId) {
      return null
    }
    const novelId = source.novelId
    await lockGroups(tx, [`node_type:${novelId}`])
    const allTypes = await tx.select({ id: nodeType.id }).from(nodeType)
      .where(eq(nodeType.novelId, novelId))
      .orderBy(asc(nodeType.sortOrder), asc(nodeType.id))
    const siblings = allTypes.map(row => row.id).filter(id => id !== sourceId)
    const targetIndex = siblings.indexOf(targetId)
    if (targetIndex < 0) {
      return null
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    const orderedIds = [
      ...siblings.slice(0, insertIndex),
      sourceId,
      ...siblings.slice(insertIndex)
    ]
    await reorderNodeTypeGroup(tx, novelId, orderedIds)
    return source.novelExternalId
  })
  if (movedNovelId) {
    invalidateQuasiStatic(NODE_TYPES_CACHE, movedNovelId)
  }
  return movedNovelId !== null
}

/** 列出节点列表。
 * @param novelId - 项目 ID
 */
export async function listNodes(novelId: string): Promise<CanonNodeDto[]> {
  const rows = await db.select(nodeSelection).from(node)
    .innerJoin(novel, eq(novel.id, node.novelId))
    .where(eq(novel.externalId, novelId))
    .orderBy(asc(node.id))
  return rows.map(toNode)
}

/** 获取节点。
 * @param nodeId - 节点 ID
 */
export async function getNode(nodeId: string): Promise<CanonNodeDto | null> {
  const id = parseDbId(nodeId)
  if (id === null) {
    return null
  }
  const [row] = await db.select(nodeSelection).from(node)
    .innerJoin(novel, eq(novel.id, node.novelId))
    .where(eq(node.id, id))
    .limit(1)
  return row ? toNode(row) : null
}

/** 创建节点。
 * @param input - 输入
 */
export async function createNode(input: CreateNodeInput): Promise<CanonNodeDto> {
  return db.transaction(async (tx) => {
    const [novelRow] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.externalId, input.novelId))
    if (!novelRow) {
      throw createError({ statusCode: 404, message: '小说不存在' })
    }
    const nodeTypeId = parseDbId(input.nodeTypeId)
    const levelId = parseDbId(input.levelId)
    if (nodeTypeId === null || levelId === null) {
      throw createError({ statusCode: 400, message: '节点类型或层级不存在' })
    }
    const [nodeTypeRow] = await tx.select({ id: nodeType.id }).from(nodeType)
      .where(and(eq(nodeType.novelId, novelRow.id), eq(nodeType.id, nodeTypeId)))
      .limit(1)
    const [levelRow] = await tx.select({ id: level.id }).from(level)
      .where(and(eq(level.novelId, novelRow.id), eq(level.id, levelId)))
      .limit(1)
    if (!nodeTypeRow || !levelRow) {
      throw createError({ statusCode: 400, message: '节点类型或层级不存在' })
    }
    const [row] = await tx.insert(node).values({
      novelId: novelRow.id,
      nodeTypeId,
      levelId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      data: input.data ?? {},
      meta: input.meta ?? {}
    }).returning({
      id: node.id,
      nodeTypeId: node.nodeTypeId,
      levelId: node.levelId,
      name: node.name,
      description: node.description,
      data: node.data,
      meta: node.meta
    })
    return toNode({ ...row!, novelId: input.novelId })
  })
}

/** 更新节点。
 * @param nodeId - 节点 ID
 * @param patch - 更新内容
 */
export async function updateNode(
  nodeId: string,
  patch: UpdateNodeInput
): Promise<CanonNodeDto | null> {
  const id = parseDbId(nodeId)
  if (id === null) {
    return null
  }
  return db.transaction(async (tx) => {
    const [current] = await tx.select({
      id: node.id,
      novelId: novel.externalId,
      internalNovelId: node.novelId,
      nodeTypeId: node.nodeTypeId,
      levelId: node.levelId,
      name: node.name,
      description: node.description,
      data: node.data,
      meta: node.meta
    }).from(node)
      .innerJoin(novel, eq(novel.id, node.novelId))
      .where(eq(node.id, id))
      .for('update', { of: node })
    if (!current) {
      return null
    }
    const nodeTypeId = patch.nodeTypeId !== undefined
      ? parseDbId(patch.nodeTypeId)
      : current.nodeTypeId
    const levelId = patch.levelId !== undefined
      ? parseDbId(patch.levelId)
      : current.levelId
    if (nodeTypeId === null || levelId === null) {
      throw createError({ statusCode: 400, message: '节点类型或层级不存在' })
    }
    if (patch.nodeTypeId !== undefined || patch.levelId !== undefined) {
      const [nodeTypeRow] = await tx.select({ id: nodeType.id }).from(nodeType)
        .where(and(
          eq(nodeType.novelId, current.internalNovelId),
          eq(nodeType.id, nodeTypeId)
        ))
        .limit(1)
      const [levelRow] = await tx.select({ id: level.id }).from(level)
        .where(and(
          eq(level.novelId, current.internalNovelId),
          eq(level.id, levelId)
        ))
        .limit(1)
      if (!nodeTypeRow || !levelRow) {
        throw createError({ statusCode: 400, message: '节点类型或层级不存在' })
      }
    }
    const updates: PgUpdateSetSource<typeof node> = {
      updatedAt: sql`now()`
    }
    if (patch.nodeTypeId !== undefined) {
      updates.nodeTypeId = nodeTypeId
    }
    if (patch.levelId !== undefined) {
      updates.levelId = levelId
    }
    if (patch.name !== undefined) {
      updates.name = patch.name.trim()
    }
    if (patch.description !== undefined) {
      updates.description = patch.description
    }
    if (patch.data !== undefined) {
      updates.data = patch.data
    }
    if (patch.meta !== undefined) {
      updates.meta = patch.meta
    }
    const [row] = await tx.update(node).set(updates).where(eq(node.id, id))
      .returning({
        id: node.id,
        nodeTypeId: node.nodeTypeId,
        levelId: node.levelId,
        name: node.name,
        description: node.description,
        data: node.data,
        meta: node.meta
      })
    return toNode({ ...row!, novelId: current.novelId })
  })
}

/** 删除节点。
 * @param nodeId - 节点 ID
 */
export async function deleteNode(nodeId: string): Promise<boolean> {
  const id = parseDbId(nodeId)
  if (id === null) {
    return false
  }
  const deleted = await db.delete(node).where(eq(node.id, id)).returning({ id: node.id })
  return deleted.length > 0
}

/** 列出校验 规则列表。
 * @param novelId - 项目 ID
 */
export async function listValidationRules(novelId: string): Promise<ValidationRuleDto[]> {
  return getCachedQuasiStatic(VALIDATION_RULES_CACHE, novelId, async () => {
    const rows = await db.select(ruleSelection).from(validationRule)
      .innerJoin(novel, eq(novel.id, validationRule.novelId))
      .where(eq(novel.externalId, novelId))
      .orderBy(asc(validationRule.id))
    return rows.map(toValidationRule)
  })
}

/** 创建校验 规则。
 * @param novelId - 项目 ID
 * @param input - 输入
 */
export async function createValidationRule(
  novelId: string,
  input: CreateValidationRuleInput
): Promise<ValidationRuleDto> {
  const created = await db.transaction(async (tx) => {
    const [novelRow] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.externalId, novelId))
    if (!novelRow) {
      throw createError({ statusCode: 404, message: '小说不存在' })
    }
    const [row] = await tx.insert(validationRule).values({
      novelId: novelRow.id,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      instruction: input.instruction.trim(),
      severity: input.severity,
      enabled: input.enabled ?? true
    }).returning({
      id: validationRule.id,
      name: validationRule.name,
      description: validationRule.description,
      instruction: validationRule.instruction,
      severity: validationRule.severity,
      enabled: validationRule.enabled,
      updatedAt: validationRule.updatedAt
    })
    return toValidationRule({ ...row!, novelId })
  })
  invalidateQuasiStatic(VALIDATION_RULES_CACHE, novelId)
  return created
}

/** 更新校验 规则。
 * @param ruleId - 规则 ID
 * @param patch - 更新内容
 */
export async function updateValidationRule(
  ruleId: string,
  patch: UpdateValidationRuleInput
): Promise<ValidationRuleDto | null> {
  const id = parseDbId(ruleId)
  if (id === null) {
    return null
  }
  const updated = await db.transaction(async (tx) => {
    const [current] = await tx.select(ruleSelection).from(validationRule)
      .innerJoin(novel, eq(novel.id, validationRule.novelId))
      .where(eq(validationRule.id, id))
      .for('update', { of: validationRule })
    if (!current) {
      return null
    }
    const updates: PgUpdateSetSource<typeof validationRule> = {
      updatedAt: sql`now()`
    }
    if (patch.name !== undefined) {
      updates.name = patch.name.trim()
    }
    if (patch.description !== undefined) {
      updates.description = patch.description.trim()
    }
    if (patch.instruction !== undefined) {
      updates.instruction = patch.instruction.trim()
    }
    if (patch.severity !== undefined) {
      updates.severity = patch.severity
    }
    if (patch.enabled !== undefined) {
      updates.enabled = patch.enabled
    }
    const [row] = await tx.update(validationRule).set(updates)
      .where(eq(validationRule.id, id))
      .returning({
        id: validationRule.id,
        name: validationRule.name,
        description: validationRule.description,
        instruction: validationRule.instruction,
        severity: validationRule.severity,
        enabled: validationRule.enabled,
        updatedAt: validationRule.updatedAt
      })
    return toValidationRule({ ...row!, novelId: current.novelId })
  })
  if (updated) {
    invalidateQuasiStatic(VALIDATION_RULES_CACHE, updated.novelId)
  }
  return updated
}

/** 删除校验 规则。
 * @param ruleId - 规则 ID
 */
export async function deleteValidationRule(ruleId: string): Promise<boolean> {
  const id = parseDbId(ruleId)
  if (id === null) {
    return false
  }
  const deletedNovelId = await db.transaction(async (tx) => {
    const [current] = await tx.select({ novelExternalId: novel.externalId }).from(validationRule)
      .innerJoin(novel, eq(novel.id, validationRule.novelId))
      .where(eq(validationRule.id, id))
      .limit(1)
    if (!current) {
      return null
    }
    const deleted = await tx.delete(validationRule).where(eq(validationRule.id, id))
      .returning({ id: validationRule.id })
    return deleted.length > 0 ? current.novelExternalId : null
  })
  if (deletedNovelId) {
    invalidateQuasiStatic(VALIDATION_RULES_CACHE, deletedNovelId)
  }
  return deletedNovelId !== null
}

/** 获取项目 章节列表。
 * @param novelId - 项目 ID
 */
export async function getNovelChapters(novelId: string): Promise<ChapterDto[]> {
  const rows = await db.select({
    ...chapterDetailSelection,
    content: chapter.content
  }).from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(eq(novel.externalId, novelId))
    .orderBy(asc(volume.sortOrder), asc(volume.id), asc(chapterVolume.sortOrder), asc(chapter.id))
  return rows.map(toChapter)
}

/** 按标题搜索并读取有界章节选项，不返回正文。
 * @param novelId - 作品 ID
 * @param query - 标题关键词
 * @param limit - 返回条数上限
 */
export async function listChapterOptions(
  novelId: string,
  query: string,
  limit: number
): Promise<ChapterOptionDto[]> {
  const conditions = [eq(novel.externalId, novelId)]
  if (query) {
    const escaped = query.replace(/[\\%_]/g, char => `\\${char}`)
    conditions.push(ilike(chapter.title, `%${escaped}%`))
  }
  const rows = await db.select({
    id: chapter.id,
    title: chapter.title,
    volumeTitle: volume.title
  })
    .from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(and(...conditions))
    .orderBy(asc(volume.sortOrder), asc(volume.id), asc(chapterVolume.sortOrder), asc(chapter.id))
    .limit(limit)
  return rows.map(row => ({
    id: String(row.id),
    title: row.title,
    volumeTitle: row.volumeTitle
  }))
}

/** 获取章节详情。
 * @param chapterId - 章节 ID
 */
export async function getChapterDetail(chapterId: string): Promise<ChapterDto | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const [row] = await db.select({
    ...chapterBaseSelection,
    content: chapter.content
  }).from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(eq(chapter.id, id))
    .limit(1)
  return row ? toChapter(row) : null
}

/** 获取章节分页。
 * @param novelId - 项目 ID
 * @param volumeId - 分卷 ID
 * @param page - 页码
 * @param pageSize - 页码 大小
 */
export async function getChapterPage(
  novelId: string,
  volumeId: string,
  page: number,
  pageSize: number
): Promise<ChapterPageDto | null> {
  const volumeIdNumber = parseDbId(volumeId)
  if (volumeIdNumber === null) {
    return null
  }
  const [volumeRow] = await db.select({ id: volume.id }).from(volume)
    .innerJoin(novel, eq(novel.id, volume.novelId))
    .where(and(
      eq(novel.externalId, novelId),
      eq(volume.id, volumeIdNumber)
    ))
    .limit(1)
  if (!volumeRow) {
    return null
  }
  const [totalRow] = await db.select({
    count: sql<number>`count(*)::int`
  }).from(chapterVolume).where(eq(chapterVolume.volumeId, volumeIdNumber))
  const total = totalRow?.count ?? 0
  const offset = (page - 1) * pageSize
  const items = await db.select(chapterBaseSelection).from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(eq(chapterVolume.volumeId, volumeIdNumber))
    .orderBy(asc(chapterVolume.sortOrder), asc(chapter.id))
    .limit(pageSize)
    .offset(offset)
  return {
    items: items.map(toChapterSummary),
    total,
    page,
    pageSize
  }
}

/** 获取章节 Stats。
 * @param novelId - 项目 ID
 */
export async function getChapterStats(novelId: string): Promise<ChapterStatsDto | null> {
  const [existing] = await db.select({ id: novel.id }).from(novel)
    .where(eq(novel.externalId, novelId))
    .limit(1)
  if (!existing) {
    return null
  }
  const rows = await db.select({
    volumeId: volume.id,
    count: sql<number>`count(${chapterVolume.chapterId})::int`
  }).from(volume)
    .leftJoin(chapterVolume, eq(chapterVolume.volumeId, volume.id))
    .innerJoin(novel, eq(novel.id, volume.novelId))
    .where(eq(novel.externalId, novelId))
    .groupBy(volume.id, volume.sortOrder)
    .orderBy(asc(volume.sortOrder), asc(volume.id))
  const volumes = rows.map(row => ({
    volumeId: String(row.volumeId),
    count: row.count
  }))
  return {
    total: volumes.reduce((total, item) => total + item.count, 0),
    volumes
  }
}

/** 获取continue 章节。
 * @param novelId - 项目 ID
 */
export async function getContinueChapter(novelId: string): Promise<ChapterSummaryDto | null> {
  const rows = await db.select(chapterBaseSelection).from(chapter)
    .innerJoin(novel, eq(novel.id, chapter.novelId))
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(eq(novel.externalId, novelId))
    .orderBy(asc(volume.sortOrder), asc(volume.id), asc(chapterVolume.sortOrder), asc(chapter.id))
  const chapters = rows.map(toChapterSummary)
  const selectedChapter = chapters.find(item => item.status === 'draft')
    ?? chapters.find(item => item.status === 'review')
    ?? [...chapters].reverse().find(item => item.status === 'canon')
    ?? chapters[0]
  return selectedChapter ?? null
}

/** 刷新小说 Stats。
 * @param tx - 事务
 * @param novelId - 小说 ID
 */
async function refreshNovelStats(tx: DbTransaction, novelId: number): Promise<void> {
  const [stats] = await tx.select({
    chapterCount: sql<number>`count(*)::int`,
    wordCount: sql<number>`coalesce(sum(${chapter.wordCount}), 0)::int`
  }).from(chapter).where(eq(chapter.novelId, novelId))
  await tx.update(novel).set({
    chapterCount: stats?.chapterCount ?? 0,
    wordCount: stats?.wordCount ?? 0,
    updatedAt: sql`now()`
  }).where(eq(novel.id, novelId))
}

/** 添加章节。
 * @param novelId - 项目 ID
 * @param input - 输入
 */
export async function addChapter(
  novelId: string,
  input: CreateChapterDto
): Promise<ChapterDto | null> {
  return db.transaction(async (tx) => {
    const [novelRow] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.externalId, novelId))
    if (!novelRow) {
      return null
    }
    let volumeRow: { id: number, title: string } | undefined
    if (input.volumeId !== undefined) {
      const volumeIdNumber = parseDbId(input.volumeId)
      if (volumeIdNumber === null) {
        return null
      }
      const [row] = await tx.select({ id: volume.id, title: volume.title }).from(volume)
        .where(and(eq(volume.id, volumeIdNumber), eq(volume.novelId, novelRow.id)))
      volumeRow = row
    } else {
      const [row] = await tx.select({ id: volume.id, title: volume.title }).from(volume)
        .where(eq(volume.novelId, novelRow.id))
        .orderBy(desc(volume.sortOrder), desc(volume.id))
        .limit(1)
      volumeRow = row
    }
    if (!volumeRow) {
      return null
    }
    await lockGroups(tx, [`chapter_volume:${volumeRow.id}`])
    await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.id, novelRow.id))
      .for('update')
    const [targetVolume] = await tx.select({ id: volume.id, title: volume.title }).from(volume)
      .where(and(eq(volume.id, volumeRow.id), eq(volume.novelId, novelRow.id)))
    if (!targetVolume) {
      return null
    }
    const [maxRow] = await tx.select({
      max: sql<number>`coalesce(max(${chapterVolume.sortOrder}), 0)::int`
    }).from(chapterVolume).where(eq(chapterVolume.volumeId, targetVolume.id))
    const sortOrder = (maxRow?.max ?? 0) + SORT_ORDER_STEP
    const title = input.title?.trim() || '未命名章节'
    const [chapterRow] = await tx.insert(chapter).values({
      novelId: novelRow.id,
      title,
      summary: '尚未填写摘要',
      content: '',
      status: 'draft',
      wordCount: 0
    }).returning({
      id: chapter.id,
      title: chapter.title,
      summary: chapter.summary,
      content: chapter.content,
      status: chapter.status,
      wordCount: chapter.wordCount,
      updatedAt: chapter.updatedAt
    })
    await tx.insert(chapterVolume).values({
      novelId: novelRow.id,
      chapterId: chapterRow!.id,
      volumeId: targetVolume.id,
      sortOrder
    })
    await refreshNovelStats(tx, novelRow.id)
    return {
      id: String(chapterRow!.id),
      novelId,
      volumeId: String(targetVolume.id),
      volumeTitle: targetVolume.title,
      title: chapterRow!.title,
      status: chapterRow!.status as ChapterSummaryDto['status'],
      wordCount: chapterRow!.wordCount,
      updatedAt: toIsoString(chapterRow!.updatedAt),
      summary: chapterRow!.summary,
      content: chapterRow!.content,
      sortOrder
    }
  })
}

/** 更新章节。
 * @param chapterId - 章节 ID
 * @param patch - 更新内容
 */
export async function updateChapter(
  chapterId: string,
  patch: UpdateChapterDto
): Promise<ChapterDto | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const updated = await db.transaction(async (tx) => {
    const [found] = await tx.select({ novelId: chapter.novelId }).from(chapter)
      .where(eq(chapter.id, id))
    if (!found) {
      return false
    }
    const novelId = found.novelId
    await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.id, novelId))
      .for('update')
    const [current] = await tx.select({ id: chapter.id }).from(chapter)
      .where(eq(chapter.id, id))
      .for('update')
    if (!current) {
      return false
    }
    const updates: PgUpdateSetSource<typeof chapter> = {
      updatedAt: sql`now()`
    }
    if (patch.title !== undefined) {
      updates.title = patch.title
    }
    if (patch.summary !== undefined) {
      updates.summary = patch.summary
    }
    if (patch.content !== undefined) {
      updates.content = patch.content
      updates.wordCount = countWords(patch.content)
    }
    if (patch.status !== undefined) {
      updates.status = patch.status
    }
    await tx.update(chapter).set(updates).where(eq(chapter.id, id))
    if (patch.content !== undefined) {
      await refreshNovelStats(tx, novelId)
    }
    return true
  })
  return updated ? getChapterDetail(chapterId) : null
}

/** 保存任务 章节 草稿，并自动创建或更新该任务的审查申请。
 * @param novelId - 项目 ID
 * @param taskId - 任务 ID
 * @param revision - 版本标识
 * @param patch - 更新内容与审查依据
 */
export async function saveTaskChapterDraft(
  novelId: string,
  taskId: string,
  revision: string,
  patch: { title: string, summary: string, content: string, evidence?: string }
): Promise<{ id: string, revision: string, approvalId: string, approvalCreated: boolean }> {
  return db.transaction(async (tx) => {
    const [novelRow] = await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.externalId, novelId))
      .for('update')
    if (!novelRow) {
      throw new Error('未找到作品')
    }
    const [target] = await tx.select({ id: chapter.id }).from(chapter)
      .innerJoin(task, and(
        eq(task.novelId, chapter.novelId),
        eq(task.chapterId, chapter.id)
      ))
      .where(and(
        eq(chapter.novelId, novelRow.id),
        eq(task.id, taskId),
        inArray(task.status, ['queued', 'running']),
        eq(chapter.status, 'draft'),
        sql`${chapter.updatedAt}::text = ${revision}`
      ))
      .for('update', { of: [chapter, task] })
    if (!target) {
      throw new Error('草稿已变更或任务不可写入，请重新读取')
    }
    const [saved] = await tx.update(chapter).set({
      title: patch.title,
      summary: patch.summary,
      content: patch.content,
      wordCount: countWords(patch.content),
      updatedAt: sql`clock_timestamp()`
    }).where(eq(chapter.id, target.id)).returning({
      id: chapter.id,
      revision: sql<string>`${chapter.updatedAt}::text`
    })
    const [activeApproval] = await tx.select({
      id: approval.id,
      status: approval.status,
      evidence: approval.evidence
    }).from(approval)
      .where(and(
        eq(approval.novelId, novelRow.id),
        eq(approval.taskId, taskId),
        eq(approval.kind, 'chapter_submit'),
        inArray(approval.status, ['queued', 'running', 'pending'])
      ))
      .orderBy(desc(approval.createdAt), desc(approval.id))
      .limit(1)
      .for('update')
    if (activeApproval && activeApproval.status !== 'queued') {
      throw new Error('章节正在审查中，暂不能修改')
    }
    const evidence = patch.evidence
      ?? activeApproval?.evidence
      ?? (patch.summary.trim() ? `章节摘要：${patch.summary.trim()}` : '章节草稿已保存，等待审查')
    const diff = [
      { label: 'chapterId', value: String(saved!.id) },
      { label: 'revision', value: saved!.revision }
    ]
    let approvalId: string
    let approvalCreated = false
    if (activeApproval) {
      approvalId = activeApproval.id
      await tx.update(approval).set({
        title: patch.title,
        evidence,
        diff,
        updatedAt: sql`now()`
      }).where(eq(approval.id, approvalId))
    } else {
      approvalId = `approval-${randomUUID()}`
      approvalCreated = true
      await tx.insert(approval).values({
        id: approvalId,
        novelId: novelRow.id,
        taskId,
        kind: 'chapter_submit',
        title: patch.title,
        description: '章节草稿审查',
        source: taskId,
        risk: 'medium',
        evidence,
        diff,
        status: 'queued'
      })
    }
    await refreshNovelStats(tx, novelRow.id)
    return {
      id: String(saved!.id),
      revision: saved!.revision,
      approvalId,
      approvalCreated
    }
  })
}

/** 删除章节。
 * @param chapterId - 章节 ID
 */
export async function deleteChapter(chapterId: string): Promise<boolean> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return false
  }
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ novelId: chapter.novelId }).from(chapter)
      .where(eq(chapter.id, id))
    if (!found) {
      return false
    }
    const novelId = found.novelId
    await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.id, novelId))
      .for('update')
    // goal/task→chapter 为 NO ACTION 复合外键；先清空引用再删除章节，保留工单与任务。
    await tx.update(goal)
      .set({ chapterId: null })
      .where(and(eq(goal.novelId, novelId), eq(goal.chapterId, id)))
    await tx.update(task)
      .set({ chapterId: null })
      .where(and(eq(task.novelId, novelId), eq(task.chapterId, id)))
    const deleted = await tx.delete(chapter).where(eq(chapter.id, id))
      .returning({ id: chapter.id })
    if (!deleted.length) {
      return false
    }
    await refreshNovelStats(tx, novelId)
    return true
  })
}

/** 移动章节。
 * @param chapterId - 章节 ID
 * @param targetVolumeId - target 分卷 ID
 */
export async function moveChapter(
  chapterId: string,
  targetVolumeId: string
): Promise<ChapterDto | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const targetId = parseDbId(targetVolumeId)
  const moved = await db.transaction(async (tx) => {
    const [chapterRow] = await tx.select({
      id: chapter.id,
      novelId: chapter.novelId,
      volumeId: chapterVolume.volumeId
    }).from(chapter)
      .leftJoin(chapterVolume, eq(chapterVolume.chapterId, chapter.id))
      .where(eq(chapter.id, id))
    if (!chapterRow) {
      return false
    }
    const [target] = targetId === null
      ? []
      : await tx.select({ id: volume.id, novelId: volume.novelId }).from(volume)
          .where(eq(volume.id, targetId))
    if (!target || target.novelId !== chapterRow.novelId) {
      throw createError({ statusCode: 400, message: '目标卷不存在或不属于同一部小说' })
    }
    if (target.id === chapterRow.volumeId) {
      throw createError({ statusCode: 400, message: '目标卷不能与当前卷相同' })
    }
    await lockGroups(tx, [`chapter_volume:${target.id}`])
    await tx.select({ id: novel.id }).from(novel)
      .where(eq(novel.id, chapterRow.novelId))
      .for('update')
    await tx.select({ id: chapter.id }).from(chapter)
      .where(eq(chapter.id, id))
      .for('update')
    const [targetCheck] = await tx.select({ id: volume.id, title: volume.title }).from(volume)
      .where(and(eq(volume.id, target.id), eq(volume.novelId, chapterRow.novelId)))
    if (!targetCheck) {
      throw createError({ statusCode: 400, message: '目标卷不存在或不属于同一部小说' })
    }
    const [maxRow] = await tx.select({
      max: sql<number>`coalesce(max(${chapterVolume.sortOrder}), 0)::int`
    }).from(chapterVolume).where(eq(chapterVolume.volumeId, target.id))
    const nextOrder = (maxRow?.max ?? 0) + SORT_ORDER_STEP
    const updated = await tx.update(chapterVolume).set({
      volumeId: target.id,
      sortOrder: nextOrder
    }).where(eq(chapterVolume.chapterId, id))
      .returning({ chapterId: chapterVolume.chapterId })
    if (!updated.length) {
      await tx.insert(chapterVolume).values({
        novelId: chapterRow.novelId,
        chapterId: id,
        volumeId: target.id,
        sortOrder: nextOrder
      })
    }
    await tx.update(chapter).set({ updatedAt: sql`now()` }).where(eq(chapter.id, id))
    await tx.update(novel).set({ updatedAt: sql`now()` }).where(eq(novel.id, chapterRow.novelId))
    return true
  })
  return moved ? getChapterDetail(chapterId) : null
}

/** 处理reorder 章节 分卷 Group。
 * @param tx - 事务
 * @param volumeId - 分卷 ID
 * @param orderedIds - ordered ID 列表
 */
async function reorderChapterVolumeGroup(
  tx: DbTransaction,
  volumeId: number,
  orderedIds: number[]
): Promise<void> {
  if (!orderedIds.length) {
    return
  }
  const [currentMax] = await tx.select({
    max: sql<number>`coalesce(max(${chapterVolume.sortOrder}), 0)::int`
  }).from(chapterVolume).where(eq(chapterVolume.volumeId, volumeId))
  const maxCurrent = currentMax?.max ?? 0
  const finalOrders = orderedIds.map((_, index) => (index + 1) * SORT_ORDER_STEP)
  const maxFinal = finalOrders[finalOrders.length - 1] ?? 0
  const base = Math.max(maxCurrent, maxFinal) + SORT_ORDER_STEP
  const temporaryOrders = orderedIds.map((_, index) => base + (index + 1) * SORT_ORDER_STEP)
  for (const [index, id] of orderedIds.entries()) {
    await tx.update(chapterVolume).set({ sortOrder: temporaryOrders[index]! }).where(and(
      eq(chapterVolume.volumeId, volumeId),
      eq(chapterVolume.chapterId, id)
    ))
  }
  for (const [index, id] of orderedIds.entries()) {
    await tx.update(chapterVolume).set({ sortOrder: finalOrders[index]! }).where(and(
      eq(chapterVolume.volumeId, volumeId),
      eq(chapterVolume.chapterId, id)
    ))
  }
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
  return db.transaction(async (tx) => {
    const [source] = await tx.select({ volumeId: chapterVolume.volumeId }).from(chapter)
      .innerJoin(chapterVolume, eq(chapterVolume.chapterId, chapter.id))
      .where(eq(chapter.id, sourceId))
    const volumeId = source?.volumeId
    if (volumeId === undefined) {
      return false
    }
    await lockGroups(tx, [`chapter_volume:${volumeId}`])
    const rows = await tx.select({ chapterId: chapterVolume.chapterId }).from(chapterVolume)
      .where(eq(chapterVolume.volumeId, volumeId))
      .orderBy(asc(chapterVolume.sortOrder), asc(chapterVolume.chapterId))
    const ids = rows.map(row => row.chapterId)
    if (!ids.includes(sourceId) || !ids.includes(targetId)) {
      return false
    }
    const siblings = ids.filter(id => id !== sourceId)
    const targetIndex = siblings.indexOf(targetId)
    if (targetIndex < 0) {
      return false
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1
    const orderedIds = [
      ...siblings.slice(0, insertIndex),
      sourceId,
      ...siblings.slice(insertIndex)
    ]
    await reorderChapterVolumeGroup(tx, volumeId, orderedIds)
    return true
  })
}

/** 获取ordered 章节 ID 列表。
 * @param executor - 查询执行器
 * @param novelId - 小说 ID
 */
async function getOrderedChapterIds(
  executor: DbExecutor,
  novelId: number
): Promise<number[]> {
  const rows = await executor.select({ id: chapter.id }).from(chapter)
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(eq(chapter.novelId, novelId))
    .orderBy(asc(volume.sortOrder), asc(volume.id), asc(chapterVolume.sortOrder), asc(chapter.id))
  return rows.map(row => row.id)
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
): Promise<ChapterPreviousCandidateDto[] | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const [chapterRow] = await db.select({ novelId: chapter.novelId }).from(chapter)
    .where(eq(chapter.id, id))
  if (!chapterRow) {
    return null
  }
  const rows = await db.select({
    id: chapter.id,
    title: chapter.title,
    volumeTitle: volume.title,
    summary: chapter.summary
  }).from(chapter)
    .innerJoin(chapterVolume, and(
      eq(chapterVolume.chapterId, chapter.id),
      eq(chapterVolume.novelId, chapter.novelId)
    ))
    .innerJoin(volume, and(
      eq(volume.id, chapterVolume.volumeId),
      eq(volume.novelId, chapter.novelId)
    ))
    .where(eq(chapter.novelId, chapterRow.novelId))
    .orderBy(asc(volume.sortOrder), asc(volume.id), asc(chapterVolume.sortOrder), asc(chapter.id))
  const currentIndex = rows.findIndex(row => row.id === id)
  if (currentIndex < 0) {
    return []
  }
  return rows.slice(0, currentIndex).map(row => ({
    id: String(row.id),
    title: row.title,
    volumeTitle: row.volumeTitle,
    summary: row.summary
  }))
}

/** 获取章节关系。
 * @param chapterId - 章节 ID
 */
export async function getChapterRelations(chapterId: string): Promise<ChapterRelationsDto | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const [chapterRow] = await db.select({ novelId: chapter.novelId }).from(chapter)
    .where(eq(chapter.id, id))
  if (!chapterRow) {
    return null
  }
  const [nodes, previous, rules, orderedIds] = await Promise.all([
    db.select({
      nodeId: chapterNodeRelation.nodeId,
      relation: chapterNodeRelation.relation,
      note: chapterNodeRelation.note
    }).from(chapterNodeRelation)
      .where(eq(chapterNodeRelation.chapterId, id))
      .orderBy(asc(chapterNodeRelation.createdAt), asc(chapterNodeRelation.nodeId)),
    db.select({
      previousChapterId: chapterPrevious.previousChapterId
    }).from(chapterPrevious)
      .where(eq(chapterPrevious.chapterId, id)),
    db.select({
      ruleId: chapterRuleRelation.ruleId,
      enabled: chapterRuleRelation.enabled
    }).from(chapterRuleRelation)
      .where(eq(chapterRuleRelation.chapterId, id))
      .orderBy(asc(chapterRuleRelation.createdAt), asc(chapterRuleRelation.ruleId)),
    getOrderedChapterIds(db, chapterRow.novelId)
  ])
  const previousIds = normalizePreviousIds(
    id,
    previous.map(row => row.previousChapterId),
    orderedIds
  )
  return {
    chapterId: String(id),
    nodeRelations: nodes.map(row => ({
      nodeId: String(row.nodeId),
      relation: row.relation,
      note: row.note
    })),
    previousChapterIds: previousIds.map(String),
    ruleRelations: rules.map(row => ({
      ruleId: String(row.ruleId),
      enabled: row.enabled
    }))
  }
}

/** 替换章节 节点 关系集合。
 * @param tx - 事务
 * @param novelId - 小说 ID
 * @param chapterId - 章节 ID
 * @param items - 条目列表
 */
async function replaceChapterNodeRelations(
  tx: DbTransaction,
  novelId: number,
  chapterId: number,
  items: NonNullable<UpdateChapterRelationsDto['nodeRelations']>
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
    const rows = await tx.select({ id: node.id }).from(node).where(and(
      eq(node.novelId, novelId),
      inArray(node.id, requestedIds)
    ))
    for (const row of rows) {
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
  await tx.delete(chapterNodeRelation).where(eq(chapterNodeRelation.chapterId, chapterId))
  if (rows.length) {
    await tx.insert(chapterNodeRelation).values(rows.map(row => ({
      novelId,
      chapterId,
      nodeId: row.nodeId,
      relation: row.relation,
      note: row.note
    })))
  }
}

/** 替换章节 规则 关系集合。
 * @param tx - 事务
 * @param novelId - 小说 ID
 * @param chapterId - 章节 ID
 * @param items - 条目列表
 */
async function replaceChapterRuleRelations(
  tx: DbTransaction,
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
    const rows = await tx.select({
      id: validationRule.id,
      enabled: validationRule.enabled
    }).from(validationRule).where(and(
      eq(validationRule.novelId, novelId),
      inArray(validationRule.id, requestedIds)
    ))
    for (const row of rows) {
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
  await tx.delete(chapterRuleRelation).where(eq(chapterRuleRelation.chapterId, chapterId))
  if (rows.length) {
    await tx.insert(chapterRuleRelation).values(rows.map(row => ({
      novelId,
      chapterId,
      ruleId: row.ruleId,
      enabled: row.enabled
    })))
  }
}

/** 更新章节关系。
 * @param chapterId - 章节 ID
 * @param patch - 更新内容
 */
export async function updateChapterRelations(
  chapterId: string,
  patch: UpdateChapterRelationsDto
): Promise<ChapterRelationsDto | null> {
  const id = parseDbId(chapterId)
  if (id === null) {
    return null
  }
  const updated = await db.transaction(async (tx) => {
    const [chapterRow] = await tx.select({ novelId: chapter.novelId }).from(chapter)
      .where(eq(chapter.id, id))
      .for('update')
    if (!chapterRow) {
      return false
    }
    const novelId = chapterRow.novelId

    if (patch.nodeRelations !== undefined) {
      await replaceChapterNodeRelations(tx, novelId, id, patch.nodeRelations)
    }

    let incomingPreviousIds: number[]
    if (patch.previousChapterIds !== undefined) {
      incomingPreviousIds = patch.previousChapterIds
        .map(value => parseDbId(value))
        .filter((value): value is number => value !== null)
    } else {
      const existing = await tx.select({
        previousChapterId: chapterPrevious.previousChapterId
      }).from(chapterPrevious)
        .where(eq(chapterPrevious.chapterId, id))
      incomingPreviousIds = existing.map(row => row.previousChapterId)
    }
    const orderedIds = await getOrderedChapterIds(tx, novelId)
    const previousIds = normalizePreviousIds(id, incomingPreviousIds, orderedIds)
    await tx.delete(chapterPrevious).where(eq(chapterPrevious.chapterId, id))
    if (previousIds.length) {
      await tx.insert(chapterPrevious).values(previousIds.map(previousChapterId => ({
        novelId,
        chapterId: id,
        previousChapterId
      })))
    }

    if (patch.ruleRelations !== undefined) {
      await replaceChapterRuleRelations(tx, novelId, id, patch.ruleRelations)
    }

    return true
  })
  return updated ? getChapterRelations(chapterId) : null
}
