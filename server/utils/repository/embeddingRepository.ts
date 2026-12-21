/** 读写向量索引及相似度检索数据。 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { db } from '../../database/client.ts'
import { chapterEmbedding, nodeEmbedding, novel } from '../../database/schema.ts'

/** Stored 向量 Record的数据结构。 */
export interface StoredEmbeddingRecord {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: string
  /** 标题。 */
  title: string
  /** 分块索引。 */
  chunkIndex: number
  /** 文本。 */
  text: string
  /** 分块内容摘要。 */
  chunkHash: string
  /** 来源摘要。 */
  sourceHash: string
  /** 向量。 */
  vector: number[]
}

/** 向量 Write Record的类型定义。 */
export type EmbeddingWriteRecord = StoredEmbeddingRecord

/** 向量 索引 Stats的数据结构。 */
export interface EmbeddingIndexStats {
  /** 文本分块。 */
  chunks: number
  /** 章节列表。 */
  chapters: number
  /** 节点列表。 */
  nodes: number
  /** 最后一个Indexed时间。 */
  lastIndexedAt: Date | null
}

/** Stored 向量 检索 结果的数据结构。 */
export interface StoredEmbeddingSearchResult {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: string
  /** 标题。 */
  title: string
  /** 分块索引。 */
  chunkIndex: number
  /** 文本。 */
  text: string
  /** 匹配分数。 */
  score: number
}

/** 解析vector。
 * @param value - 值
 */
function parseVector(value: unknown): number[] {
  if (Array.isArray(value)) {
    return value.map(Number).filter(Number.isFinite)
  }
  if (typeof value !== 'string') {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed)
      ? parsed.map(Number).filter(Number.isFinite)
      : []
  } catch {
    return []
  }
}

/** 处理vector Literal。
 * @param vector - 向量
 */
function vectorLiteral(vector: number[]) {
  return `[${vector.join(',')}]`
}

/** 解析db ID。
 * @param value - 值
 */
function parseDbId(value: string) {
  if (!/^\d+$/.test(value)) {
    return null
  }
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 2147483647
    ? parsed
    : null
}

/** 获取stored 向量列表。
 * @param novelId - 项目 ID
 */
export async function getStoredEmbeddings(
  novelId: string
): Promise<StoredEmbeddingRecord[]> {
  const chapterRows = db.select({
    sourceType: sql<EmbeddingSourceType>`'chapter'`.as('sourceType'),
    sourceId: chapterEmbedding.chapterId,
    title: chapterEmbedding.title,
    chunkIndex: chapterEmbedding.chunkIndex,
    text: chapterEmbedding.chunkText,
    chunkHash: chapterEmbedding.chunkHash,
    sourceHash: chapterEmbedding.sourceHash,
    embedding: chapterEmbedding.embedding
  }).from(chapterEmbedding)
    .innerJoin(novel, eq(novel.id, chapterEmbedding.novelId))
    .where(eq(novel.externalId, novelId))

  const nodeRows = db.select({
    sourceType: sql<EmbeddingSourceType>`'node'`.as('sourceType'),
    sourceId: nodeEmbedding.nodeId,
    title: nodeEmbedding.title,
    chunkIndex: nodeEmbedding.chunkIndex,
    text: nodeEmbedding.chunkText,
    chunkHash: nodeEmbedding.chunkHash,
    sourceHash: nodeEmbedding.sourceHash,
    embedding: nodeEmbedding.embedding
  }).from(nodeEmbedding)
    .innerJoin(novel, eq(novel.id, nodeEmbedding.novelId))
    .where(eq(novel.externalId, novelId))

  const stored = chapterRows.unionAll(nodeRows).as('stored')
  const rows = await db.select().from(stored)
    .orderBy(asc(stored.sourceType), asc(stored.sourceId), asc(stored.chunkIndex))
  return rows.map(row => ({
    sourceType: row.sourceType,
    sourceId: String(row.sourceId),
    title: row.title,
    chunkIndex: row.chunkIndex,
    text: row.text,
    chunkHash: row.chunkHash,
    sourceHash: row.sourceHash,
    vector: parseVector(row.embedding)
  }))
}

/** 判断是否存在stored 向量列表。
 * @param novelId - 项目 ID
 */
export async function hasStoredEmbeddings(novelId: string) {
  const [chapters, nodes] = await Promise.all([
    db.select({ id: chapterEmbedding.id })
      .from(chapterEmbedding)
      .innerJoin(novel, eq(novel.id, chapterEmbedding.novelId))
      .where(eq(novel.externalId, novelId))
      .limit(1),
    db.select({ id: nodeEmbedding.id })
      .from(nodeEmbedding)
      .innerJoin(novel, eq(novel.id, nodeEmbedding.novelId))
      .where(eq(novel.externalId, novelId))
      .limit(1)
  ])
  return chapters.length > 0 || nodes.length > 0
}

/** 获取向量 索引 Stats。
 * @param novelId - 项目 ID
 */
export async function getEmbeddingIndexStats(
  novelId: string
): Promise<EmbeddingIndexStats> {
  const [chapterStats, nodeStats] = await Promise.all([
    db.select({
      chapters: sql<number>`count(distinct ${chapterEmbedding.chapterId})::int`.as('chapters'),
      chunks: sql<number>`count(*)::int`.as('chunks'),
      lastIndexedAt: sql<Date | null>`max(${chapterEmbedding.updatedAt})`.as('lastIndexedAt')
    }).from(chapterEmbedding)
      .innerJoin(novel, eq(novel.id, chapterEmbedding.novelId))
      .where(eq(novel.externalId, novelId)),
    db.select({
      nodes: sql<number>`count(distinct ${nodeEmbedding.nodeId})::int`.as('nodes'),
      chunks: sql<number>`count(*)::int`.as('chunks'),
      lastIndexedAt: sql<Date | null>`max(${nodeEmbedding.updatedAt})`.as('lastIndexedAt')
    }).from(nodeEmbedding)
      .innerJoin(novel, eq(novel.id, nodeEmbedding.novelId))
      .where(eq(novel.externalId, novelId))
  ])
  const chapterRow = chapterStats[0]
  const nodeRow = nodeStats[0]
  const candidates = [chapterRow?.lastIndexedAt, nodeRow?.lastIndexedAt]
    .filter((value): value is Date => value instanceof Date)
  return {
    chunks: (chapterRow?.chunks ?? 0) + (nodeRow?.chunks ?? 0),
    chapters: chapterRow?.chapters ?? 0,
    nodes: nodeRow?.nodes ?? 0,
    lastIndexedAt: candidates.length
      ? new Date(Math.max(...candidates.map(value => value.getTime())))
      : null
  }
}

/** 清除全部向量索引，用于全局向量化模型或供应方连接变化时失效旧向量。 */
export async function clearAllEmbeddings() {
  await db.transaction(async (tx) => {
    await tx.delete(chapterEmbedding)
    await tx.delete(nodeEmbedding)
  })
}

/** 检索stored 向量列表。
 * @param novelId - 项目 ID
 * @param queryVector - 查询 Vector
 * @param options - 选项
 */
export async function searchStoredEmbeddings(
  novelId: string,
  queryVector: number[],
  options: {
    /** 数量上限。 */
    limit: number
    /** 章节ID 列表。 */
    chapterIds?: string[]
  }
): Promise<StoredEmbeddingSearchResult[]> {
  const [novelRow] = await db.select({ id: novel.id })
    .from(novel)
    .where(eq(novel.externalId, novelId))
    .limit(1)
  const novelDbId = novelRow?.id
  if (novelDbId === undefined) {
    return []
  }

  const vector = vectorLiteral(queryVector)
  const candidateLimit = Math.max(options.limit * 4, 40)
  const chapterIds = options.chapterIds === undefined
    ? undefined
    : options.chapterIds
        .map(parseDbId)
        .filter((id): id is number => id !== null)
  const results: StoredEmbeddingSearchResult[] = []

  if (chapterIds === undefined || chapterIds.length) {
    const chapters = await db.select({
      sourceType: sql<EmbeddingSourceType>`'chapter'`.as('sourceType'),
      sourceId: chapterEmbedding.chapterId,
      title: chapterEmbedding.title,
      chunkIndex: chapterEmbedding.chunkIndex,
      text: chapterEmbedding.chunkText,
      score: sql<number>`(1 - (${chapterEmbedding.embedding} <=> ${vector}::vector))::float8`.as('score')
    }).from(chapterEmbedding)
      .where(and(
        eq(chapterEmbedding.novelId, novelDbId),
        chapterIds === undefined ? undefined : inArray(chapterEmbedding.chapterId, chapterIds)
      ))
      .orderBy(sql`${chapterEmbedding.embedding} <=> ${vector}::vector`)
      .limit(candidateLimit)
    results.push(...chapters.map(row => ({
      sourceType: row.sourceType,
      sourceId: String(row.sourceId),
      title: row.title,
      chunkIndex: row.chunkIndex,
      text: row.text,
      score: Number(row.score)
    })))
  }

  const nodes = await db.select({
    sourceType: sql<EmbeddingSourceType>`'node'`.as('sourceType'),
    sourceId: nodeEmbedding.nodeId,
    title: nodeEmbedding.title,
    chunkIndex: nodeEmbedding.chunkIndex,
    text: nodeEmbedding.chunkText,
    score: sql<number>`(1 - (${nodeEmbedding.embedding} <=> ${vector}::vector))::float8`.as('score')
  }).from(nodeEmbedding)
    .where(eq(nodeEmbedding.novelId, novelDbId))
    .orderBy(sql`${nodeEmbedding.embedding} <=> ${vector}::vector`)
    .limit(candidateLimit)
  results.push(...nodes.map(row => ({
    sourceType: row.sourceType,
    sourceId: String(row.sourceId),
    title: row.title,
    chunkIndex: row.chunkIndex,
    text: row.text,
    score: Number(row.score)
  })))

  return results.sort((left, right) => right.score - left.score)
}

/** 替换stored 向量列表。
 * @param novelId - 项目 ID
 * @param records - records
 * @param options - 选项
 */
export async function replaceStoredEmbeddings(
  novelId: string,
  records: EmbeddingWriteRecord[],
  options: {
    /** replace项目。 */
    replaceAll: boolean
    /** 来源引用列表。 */
    sourceRefs: Array<{ sourceType: EmbeddingSourceType, sourceId: string }>
  }
) {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: novel.id })
      .from(novel)
      .where(eq(novel.externalId, novelId))
      .for('update')
    const novelDbId = found?.id
    if (novelDbId === undefined) {
      return 0
    }

    if (options.replaceAll) {
      await tx.delete(chapterEmbedding).where(eq(chapterEmbedding.novelId, novelDbId))
      await tx.delete(nodeEmbedding).where(eq(nodeEmbedding.novelId, novelDbId))
    } else {
      const chapterIds = options.sourceRefs
        .filter(ref => ref.sourceType === 'chapter')
        .map(ref => parseDbId(ref.sourceId))
        .filter((id): id is number => id !== null)
      const nodeIds = options.sourceRefs
        .filter(ref => ref.sourceType === 'node')
        .map(ref => parseDbId(ref.sourceId))
        .filter((id): id is number => id !== null)
      if (chapterIds.length) {
        await tx.delete(chapterEmbedding).where(and(
          eq(chapterEmbedding.novelId, novelDbId),
          inArray(chapterEmbedding.chapterId, chapterIds)
        ))
      }
      if (nodeIds.length) {
        await tx.delete(nodeEmbedding).where(and(
          eq(nodeEmbedding.novelId, novelDbId),
          inArray(nodeEmbedding.nodeId, nodeIds)
        ))
      }
    }

    const rows = records.flatMap((record) => {
      const sourceId = parseDbId(record.sourceId)
      return sourceId === null ? [] : [{ ...record, sourceId }]
    })
    const chapterRecords = rows.filter(record => record.sourceType === 'chapter')
    const nodeRecords = rows.filter(record => record.sourceType === 'node')

    for (let start = 0; start < chapterRecords.length; start += 100) {
      const batch = chapterRecords.slice(start, start + 100)
      await tx.insert(chapterEmbedding).values(batch.map(record => ({
        novelId: novelDbId,
        chapterId: record.sourceId,
        chunkIndex: record.chunkIndex,
        title: record.title,
        chunkText: record.text,
        chunkHash: record.chunkHash,
        sourceHash: record.sourceHash,
        embedding: record.vector
      })))
    }

    for (let start = 0; start < nodeRecords.length; start += 100) {
      const batch = nodeRecords.slice(start, start + 100)
      await tx.insert(nodeEmbedding).values(batch.map(record => ({
        novelId: novelDbId,
        nodeId: record.sourceId,
        chunkIndex: record.chunkIndex,
        title: record.title,
        chunkText: record.text,
        chunkHash: record.chunkHash,
        sourceHash: record.sourceHash,
        embedding: record.vector
      })))
    }

    return records.length
  })
}
