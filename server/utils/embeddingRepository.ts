import type { EmbeddingSourceType } from '../../app/types/studio'
import { pool } from '../database/client'

export interface StoredEmbeddingRecord {
  sourceType: EmbeddingSourceType
  sourceId: string
  title: string
  chunkIndex: number
  text: string
  chunkHash: string
  sourceHash: string
  vector: number[]
}

export type EmbeddingWriteRecord = StoredEmbeddingRecord

export interface EmbeddingIndexStats {
  chunks: number
  chapters: number
  nodes: number
  lastIndexedAt: Date | null
}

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

function vectorLiteral(vector: number[]) {
  return `[${vector.join(',')}]`
}

function parseDbId(value: string) {
  if (!/^\d+$/.test(value)) {
    return null
  }
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 2147483647
    ? parsed
    : null
}

interface StoredRow {
  sourceType: EmbeddingSourceType
  sourceId: number
  title: string
  chunkIndex: number
  text: string
  chunkHash: string
  sourceHash: string
  embedding: string
}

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

export async function getEmbeddingIndexStats(
  projectId: string,
  providerId: string,
  modelId: string
): Promise<EmbeddingIndexStats> {
  const result = await pool.query<{
    chapters: number
    nodes: number
    chapterChunks: number
    nodeChunks: number
    chapterLastIndexedAt: Date | null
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

export async function replaceStoredEmbeddings(
  projectId: string,
  providerId: string,
  modelId: string,
  records: EmbeddingWriteRecord[],
  options: {
    replaceProject: boolean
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

    for (const record of records) {
      const sourceId = parseDbId(record.sourceId)
      if (sourceId === null) {
        continue
      }
      if (record.sourceType === 'chapter') {
        await client.query(
          `insert into chapter_embedding
             (novel_id, chapter_id, chunk_index, title, chunk_text, chunk_hash, source_hash,
              provider_id, model_id, embedding)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::vector)`,
          [
            novelId,
            sourceId,
            record.chunkIndex,
            record.title,
            record.text,
            record.chunkHash,
            record.sourceHash,
            providerId,
            modelId,
            vectorLiteral(record.vector)
          ]
        )
      } else {
        await client.query(
          `insert into node_embedding
             (novel_id, node_id, chunk_index, title, chunk_text, chunk_hash, source_hash,
              provider_id, model_id, embedding)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::vector)`,
          [
            novelId,
            sourceId,
            record.chunkIndex,
            record.title,
            record.text,
            record.chunkHash,
            record.sourceHash,
            providerId,
            modelId,
            vectorLiteral(record.vector)
          ]
        )
      }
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
