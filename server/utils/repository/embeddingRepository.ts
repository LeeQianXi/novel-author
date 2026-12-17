/** 读写向量索引及相似度检索数据。 */
import type { EmbeddingSourceType } from '~/types/studio.ts'
import { pool } from '../../database/client.ts'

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

/** Stored Row的数据结构。 */
interface StoredRow {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: number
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
  embedding: string
}

/** 检索 Row的数据结构。 */
interface SearchRow {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: number
  /** 标题。 */
  title: string
  /** 分块索引。 */
  chunkIndex: number
  /** 文本。 */
  text: string
  /** 匹配分数。 */
  score: number
}

/** 获取stored 向量列表。
 * @param projectId - 项目 ID
 * @param providerId - 供应方 ID
 * @param modelId - 模型 ID
 */
export async function getStoredEmbeddings(
  projectId: string,
  providerId: string,
  modelId: string
): Promise<StoredEmbeddingRecord[]> {
  const result = await pool.query<StoredRow>(
    `select 'chapter' as "sourceType", ce.chapter_id as "sourceId",
            ce.title, ce.chunk_index as "chunkIndex", ce.chunk_text as "text",
            ce.chunk_hash as "chunkHash", ce.source_hash as "sourceHash",
            ce.embedding::text as embedding
     from chapter_embedding ce
     join novel n on n.id = ce.novel_id
     where n.external_id = $1 and ce.provider_id = $2 and ce.model_id = $3
     union all
     select 'node' as "sourceType", ne.node_id as "sourceId",
            ne.title, ne.chunk_index as "chunkIndex", ne.chunk_text as "text",
            ne.chunk_hash as "chunkHash", ne.source_hash as "sourceHash",
            ne.embedding::text as embedding
     from node_embedding ne
     join novel n on n.id = ne.novel_id
     where n.external_id = $1 and ne.provider_id = $2 and ne.model_id = $3
     order by "sourceType", "sourceId", "chunkIndex"`,
    [projectId, providerId, modelId]
  )
  return result.rows.map(row => ({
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
 * @param projectId - 项目 ID
 * @param providerId - 供应方 ID
 * @param modelId - 模型 ID
 */
export async function hasStoredEmbeddings(
  projectId: string,
  providerId: string,
  modelId: string
) {
  const result = await pool.query<{ exists: boolean }>(
    `select (
       exists(
         select 1 from chapter_embedding ce
         join novel n on n.id = ce.novel_id
         where n.external_id = $1 and ce.provider_id = $2 and ce.model_id = $3
       )
       or exists(
         select 1 from node_embedding ne
         join novel n on n.id = ne.novel_id
         where n.external_id = $1 and ne.provider_id = $2 and ne.model_id = $3
       )
     ) as "exists"`,
    [projectId, providerId, modelId]
  )
  return result.rows[0]?.exists ?? false
}

/** 获取向量 索引 Stats。
 * @param projectId - 项目 ID
 * @param providerId - 供应方 ID
 * @param modelId - 模型 ID
 */
export async function getEmbeddingIndexStats(
  projectId: string,
  providerId: string,
  modelId: string
): Promise<EmbeddingIndexStats> {
  const result = await pool.query<{
    /** 章节列表。 */
    chapters: number
    /** 节点列表。 */
    nodes: number
    /** 章节文本分块。 */
    chapterChunks: number
    /** 节点文本分块。 */
    nodeChunks: number
    /** 章节最后一个Indexed时间。 */
    chapterLastIndexedAt: Date | null
    /** 节点最后一个Indexed时间。 */
    nodeLastIndexedAt: Date | null
  }>(
    `select
       (select count(distinct ce.chapter_id)::int
        from chapter_embedding ce
        join novel n on n.id = ce.novel_id
        where n.external_id = $1 and ce.provider_id = $2 and ce.model_id = $3) as chapters,
       (select count(distinct ne.node_id)::int
        from node_embedding ne
        join novel n on n.id = ne.novel_id
        where n.external_id = $1 and ne.provider_id = $2 and ne.model_id = $3) as nodes,
       (select count(*)::int
        from chapter_embedding ce
        join novel n on n.id = ce.novel_id
        where n.external_id = $1 and ce.provider_id = $2 and ce.model_id = $3) as "chapterChunks",
       (select count(*)::int
        from node_embedding ne
        join novel n on n.id = ne.novel_id
        where n.external_id = $1 and ne.provider_id = $2 and ne.model_id = $3) as "nodeChunks",
       (select max(ce.updated_at)
        from chapter_embedding ce
        join novel n on n.id = ce.novel_id
        where n.external_id = $1 and ce.provider_id = $2 and ce.model_id = $3) as "chapterLastIndexedAt",
       (select max(ne.updated_at)
        from node_embedding ne
        join novel n on n.id = ne.novel_id
        where n.external_id = $1 and ne.provider_id = $2 and ne.model_id = $3) as "nodeLastIndexedAt"`,
    [projectId, providerId, modelId]
  )
  const row = result.rows[0]
  const candidates = [row?.chapterLastIndexedAt, row?.nodeLastIndexedAt]
    .filter((value): value is Date => value instanceof Date)
  return {
    chunks: (row?.chapterChunks ?? 0) + (row?.nodeChunks ?? 0),
    chapters: row?.chapters ?? 0,
    nodes: row?.nodes ?? 0,
    lastIndexedAt: candidates.length
      ? new Date(Math.max(...candidates.map(value => value.getTime())))
      : null
  }
}

/** 清除项目 向量列表。
 * @param projectId - 项目 ID
 */
export async function clearProjectEmbeddings(projectId: string) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(
      `delete from chapter_embedding ce
       using novel n
       where ce.novel_id = n.id and n.external_id = $1`,
      [projectId]
    )
    await client.query(
      `delete from node_embedding ne
       using novel n
       where ne.novel_id = n.id and n.external_id = $1`,
      [projectId]
    )
    await client.query('commit')
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 清除供应方 向量列表。
 * @param providerId - 供应方 ID
 */
export async function clearProviderEmbeddings(providerId: string) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query('delete from chapter_embedding where provider_id = $1', [providerId])
    await client.query('delete from node_embedding where provider_id = $1', [providerId])
    await client.query('commit')
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 检索stored 向量列表。
 * @param projectId - 项目 ID
 * @param providerId - 供应方 ID
 * @param modelId - 模型 ID
 * @param queryVector - 查询 Vector
 * @param options - 选项
 */
export async function searchStoredEmbeddings(
  projectId: string,
  providerId: string,
  modelId: string,
  queryVector: number[],
  options: {
    /** 数量上限。 */
    limit: number
    /** 章节ID 列表。 */
    chapterIds?: string[]
  }
): Promise<StoredEmbeddingSearchResult[]> {
  const novel = await pool.query<{ id: number }>(
    'select id from novel where external_id = $1',
    [projectId]
  )
  const novelId = novel.rows[0]?.id
  if (novelId === undefined) {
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
    const params: unknown[] = [novelId, providerId, modelId, vector, candidateLimit]
    let chapterFilter = ''
    if (chapterIds !== undefined) {
      params.push(chapterIds)
      chapterFilter = ' and ce.chapter_id = any($6::int[])'
    }
    const chapters = await pool.query<SearchRow>(
      `select 'chapter' as "sourceType", ce.chapter_id as "sourceId", ce.title,
              ce.chunk_index as "chunkIndex", ce.chunk_text as "text",
              (1 - (ce.embedding <=> $4::vector))::float8 as score
       from chapter_embedding ce
       where ce.novel_id = $1 and ce.provider_id = $2 and ce.model_id = $3${chapterFilter}
       order by ce.embedding <=> $4::vector
       limit $5`,
      params
    )
    results.push(...chapters.rows.map(row => ({
      sourceType: row.sourceType,
      sourceId: String(row.sourceId),
      title: row.title,
      chunkIndex: row.chunkIndex,
      text: row.text,
      score: Number(row.score)
    })))
  }

  const nodes = await pool.query<SearchRow>(
    `select 'node' as "sourceType", ne.node_id as "sourceId", ne.title,
            ne.chunk_index as "chunkIndex", ne.chunk_text as "text",
            (1 - (ne.embedding <=> $4::vector))::float8 as score
     from node_embedding ne
     where ne.novel_id = $1 and ne.provider_id = $2 and ne.model_id = $3
     order by ne.embedding <=> $4::vector
     limit $5`,
    [novelId, providerId, modelId, vector, candidateLimit]
  )
  results.push(...nodes.rows.map(row => ({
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
 * @param projectId - 项目 ID
 * @param providerId - 供应方 ID
 * @param modelId - 模型 ID
 * @param records - records
 * @param options - 选项
 */
export async function replaceStoredEmbeddings(
  projectId: string,
  providerId: string,
  modelId: string,
  records: EmbeddingWriteRecord[],
  options: {
    /** replace项目。 */
    replaceProject: boolean
    /** 来源引用列表。 */
    sourceRefs: Array<{ sourceType: EmbeddingSourceType, sourceId: string }>
  }
) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query<{ id: number }>(
      'select id from novel where external_id = $1 for update',
      [projectId]
    )
    const novelId = found.rows[0]?.id
    if (novelId === undefined) {
      await client.query('rollback')
      return 0
    }

    if (options.replaceProject) {
      await client.query('delete from chapter_embedding where novel_id = $1', [novelId])
      await client.query('delete from node_embedding where novel_id = $1', [novelId])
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
        await client.query(
          'delete from chapter_embedding where novel_id = $1 and chapter_id = any($2::int[])',
          [novelId, chapterIds]
        )
      }
      if (nodeIds.length) {
        await client.query(
          'delete from node_embedding where novel_id = $1 and node_id = any($2::int[])',
          [novelId, nodeIds]
        )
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
      await client.query(
        `insert into chapter_embedding
           (novel_id, chapter_id, chunk_index, title, chunk_text, chunk_hash, source_hash,
            provider_id, model_id, embedding)
         select $1, u.chapter_id, u.chunk_index, u.title, u.chunk_text, u.chunk_hash,
                u.source_hash, $2, $3, u.embedding::vector
         from unnest(
           $4::int[], $5::int[], $6::text[], $7::text[], $8::text[], $9::text[], $10::text[]
         ) as u(chapter_id, chunk_index, title, chunk_text, chunk_hash, source_hash, embedding)`,
        [
          novelId,
          providerId,
          modelId,
          batch.map(record => record.sourceId),
          batch.map(record => record.chunkIndex),
          batch.map(record => record.title),
          batch.map(record => record.text),
          batch.map(record => record.chunkHash),
          batch.map(record => record.sourceHash),
          batch.map(record => vectorLiteral(record.vector))
        ]
      )
    }

    for (let start = 0; start < nodeRecords.length; start += 100) {
      const batch = nodeRecords.slice(start, start + 100)
      await client.query(
        `insert into node_embedding
           (novel_id, node_id, chunk_index, title, chunk_text, chunk_hash, source_hash,
            provider_id, model_id, embedding)
         select $1, u.node_id, u.chunk_index, u.title, u.chunk_text, u.chunk_hash,
                u.source_hash, $2, $3, u.embedding::vector
         from unnest(
           $4::int[], $5::int[], $6::text[], $7::text[], $8::text[], $9::text[], $10::text[]
         ) as u(node_id, chunk_index, title, chunk_text, chunk_hash, source_hash, embedding)`,
        [
          novelId,
          providerId,
          modelId,
          batch.map(record => record.sourceId),
          batch.map(record => record.chunkIndex),
          batch.map(record => record.title),
          batch.map(record => record.text),
          batch.map(record => record.chunkHash),
          batch.map(record => record.sourceHash),
          batch.map(record => vectorLiteral(record.vector))
        ]
      )
    }

    await client.query('commit')
    return records.length
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
