/** 定义章节与节点向量索引相关表。 */
import { sql } from 'drizzle-orm'
import { check, foreignKey, index, integer, pgTable, text, timestamp, uniqueIndex, varchar, vector } from 'drizzle-orm/pg-core'
import { EMBEDDING_DIMENSIONS } from '../../../shared/constants.ts'
import { chapter, node, novel } from './works.ts'

// 使用 PostgreSQL 的 vector 扩展（pgvector）；迁移 0003 已创建表与索引。
/** 向量表是显式物化索引缓存；novel_id 是高频率过滤键，并用复合外键保证来源同小说。 */
export const chapterEmbedding = pgTable('chapter_embedding', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  chapterId: integer('chapter_id').notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  title: varchar('title', { length: 200 }).notNull().default(''),
  chunkText: text('chunk_text').notNull(),
  chunkHash: varchar('chunk_hash', { length: 64 }).notNull(),
  sourceHash: varchar('source_hash', { length: 64 }).notNull(),
  embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('chapter_embedding_chunk_unique').on(table.chapterId, table.chunkIndex),
  index('chapter_embedding_novel_id_idx').on(table.novelId),
  index('chapter_embedding_vector_hnsw_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
  foreignKey({
    name: 'chapter_embedding_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('cascade'),
  check('chapter_embedding_chunk_index_nonnegative', sql`${table.chunkIndex} >= 0`)
])

/** 章节向量行。 */
export type ChapterEmbeddingRow = typeof chapterEmbedding.$inferSelect
/** 新建章节向量行。 */
export type ChapterEmbeddingInsertRow = typeof chapterEmbedding.$inferInsert

/** 节点向量。 */
export const nodeEmbedding = pgTable('node_embedding', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  nodeId: integer('node_id').notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  title: varchar('title', { length: 200 }).notNull().default(''),
  chunkText: text('chunk_text').notNull(),
  chunkHash: varchar('chunk_hash', { length: 64 }).notNull(),
  sourceHash: varchar('source_hash', { length: 64 }).notNull(),
  embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('node_embedding_chunk_unique').on(table.nodeId, table.chunkIndex),
  index('node_embedding_novel_id_idx').on(table.novelId),
  index('node_embedding_vector_hnsw_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
  foreignKey({
    name: 'node_embedding_novel_node_fk',
    columns: [table.novelId, table.nodeId],
    foreignColumns: [node.novelId, node.id]
  }).onDelete('cascade'),
  check('node_embedding_chunk_index_nonnegative', sql`${table.chunkIndex} >= 0`)
])

/** 节点向量行。 */
export type NodeEmbeddingRow = typeof nodeEmbedding.$inferSelect
/** 新建节点向量行。 */
export type NodeEmbeddingInsertRow = typeof nodeEmbedding.$inferInsert
