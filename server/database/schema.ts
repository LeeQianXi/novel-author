/** 定义数据库表、索引及约束。 */
import { sql } from 'drizzle-orm'
import { boolean, check, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, varchar, vector } from 'drizzle-orm/pg-core'
import type { NodeField } from '../../app/types/studio'
import { EMBEDDING_DIMENSIONS } from '../../app/types/enums'
import type { NodeTypeField } from './validation'

/** 小说。 */
export const novel = pgTable('novel', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  externalId: varchar('external_id', { length: 64 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  coverUrl: text('cover_url'),
  cover: varchar('cover', { length: 20 }).notNull().default('amber'),
  summary: text('summary'),
  genre: varchar('genre', { length: 50 }),
  tags: jsonb('tags').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  targetWords: integer('target_words').notNull().default(0),
  // 高频统计缓存；由服务层事务随章节写入维护。
  wordCount: integer('word_count').notNull().default(0),
  chapterCount: integer('chapter_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('novel_external_id_unique').on(table.externalId),
  check('novel_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('novel_cover_valid', sql`${table.cover} in ('amber', 'jade', 'indigo', 'rose')`),
  check('novel_status_valid', sql`${table.status} in ('draft', 'serializing', 'completed')`),
  check('novel_genre_valid', sql`${table.genre} is null or ${table.genre} in ('eastern_mystery', 'eastern_fantasy', 'mystery', 'road_fantasy', 'urban', 'science_fiction', 'historical')`),
  check('novel_target_words_nonnegative', sql`${table.targetWords} >= 0`),
  check('novel_word_count_nonnegative', sql`${table.wordCount} >= 0`),
  check('novel_chapter_count_nonnegative', sql`${table.chapterCount} >= 0`)
])

/** 小说的类型定义。 */
export type Novel = typeof novel.$inferSelect
/** New 小说的类型定义。 */
export type NewNovel = typeof novel.$inferInsert

/** 供应方。 */
export const provider = pgTable('provider', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  protocol: varchar('protocol', { length: 30 }).notNull(),
  baseUrl: text('base_url').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('unconfigured'),
  keyHint: varchar('key_hint', { length: 80 }).notNull().default('—'),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('provider_name_not_blank', sql`btrim(${table.name}) <> ''`),
  check('provider_base_url_not_blank', sql`btrim(${table.baseUrl}) <> ''`),
  check('provider_protocol_valid', sql`${table.protocol} in ('openai', 'anthropic', 'ollama', 'openrouter')`),
  check('provider_status_valid', sql`${table.status} in ('connected', 'configured', 'unconfigured')`)
])

/** 供应方的类型定义。 */
export type Provider = typeof provider.$inferSelect
/** New 供应方的类型定义。 */
export type NewProvider = typeof provider.$inferInsert

/** API Key 由应用层使用 AES-256-GCM 加密；主密钥来自环境变量 PROVIDER_ENCRYPTION_KEY。 */
export const providerCredential = pgTable('provider_credential', {
  providerId: varchar('provider_id', { length: 64 }).primaryKey().references(() => provider.id, { onDelete: 'cascade' }),
  apiKeyCiphertext: text('api_key_ciphertext').notNull(),
  apiKeyIv: varchar('api_key_iv', { length: 64 }).notNull(),
  apiKeyAuthTag: varchar('api_key_auth_tag', { length: 64 }).notNull(),
  keyVersion: integer('key_version').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('provider_credential_key_version_positive', sql`${table.keyVersion} >= 1`)
])

/** 供应方 凭据的类型定义。 */
export type ProviderCredential = typeof providerCredential.$inferSelect
/** New 供应方 凭据的类型定义。 */
export type NewProviderCredential = typeof providerCredential.$inferInsert

/** 供应方 模型。 */
export const providerModel = pgTable('provider_model', {
  providerId: varchar('provider_id', { length: 64 }).notNull().references(() => provider.id, { onDelete: 'cascade' }),
  modelId: varchar('model_id', { length: 200 }).notNull(),
  name: varchar('name', { length: 200 }).notNull(),
  contextWindow: varchar('context_window', { length: 24 }).notNull().default('—'),
  maxOutput: varchar('max_output', { length: 24 }).notNull().default('—'),
  caps: jsonb('caps').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  price: varchar('price', { length: 200 }).notNull().default('—'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.providerId, table.modelId] }),
  index('provider_model_provider_id_idx').on(table.providerId),
  check('provider_model_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

/** 供应方 模型的类型定义。 */
export type ProviderModel = typeof providerModel.$inferSelect
/** New 供应方 模型的类型定义。 */
export type NewProviderModel = typeof providerModel.$inferInsert

/** 工作台全局设置：单行记录，持久化新建作品默认值等全局配置。 */
export const workspaceSetting = pgTable('workspace_setting', {
  id: varchar('id', { length: 32 }).primaryKey().default('default'),
  defaultGenre: varchar('default_genre', { length: 50 }).notNull().default('eastern_mystery'),
  defaultTargetWords: integer('default_target_words').notNull().default(200000),
  taskRefreshSeconds: integer('task_refresh_seconds').notNull().default(5),
  embeddingProviderModel: varchar('embedding_provider_model', { length: 300 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('workspace_setting_singleton', sql`${table.id} = 'default'`),
  check('workspace_setting_default_genre_valid', sql`${table.defaultGenre} in ('eastern_mystery', 'eastern_fantasy', 'mystery', 'road_fantasy', 'urban', 'science_fiction', 'historical')`),
  check('workspace_setting_default_target_words_positive', sql`${table.defaultTargetWords} > 0`),
  check('workspace_setting_task_refresh_seconds_valid', sql`${table.taskRefreshSeconds} >= 1 and ${table.taskRefreshSeconds} <= 60`),
  check('workspace_setting_embedding_provider_model_not_blank', sql`${table.embeddingProviderModel} is null or btrim(${table.embeddingProviderModel}) <> ''`)
])

/** 工作台全局设置的类型定义。 */
export type WorkspaceSetting = typeof workspaceSetting.$inferSelect
/** New 工作台全局设置的类型定义。 */
export type NewWorkspaceSetting = typeof workspaceSetting.$inferInsert

/** 全局模型池：按角色为模型配置副本数；同一角色可混合多个模型。 */
export const modelPool = pgTable('model_pool', {
  id: varchar('id', { length: 64 }).primaryKey(),
  role: varchar('role', { length: 20 }).notNull(),
  providerModel: varchar('provider_model', { length: 300 }).notNull(),
  scale: integer('scale').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('model_pool_role_provider_model_unique').on(table.role, table.providerModel),
  index('model_pool_role_idx').on(table.role),
  check('model_pool_role_valid', sql`${table.role} in ('planner', 'worker', 'checker')`),
  check('model_pool_provider_model_not_blank', sql`btrim(${table.providerModel}) <> ''`),
  check('model_pool_scale_valid', sql`${table.scale} >= 1 and ${table.scale} <= 16`)
])

/** 全局模型池条目的类型定义。 */
export type ModelPool = typeof modelPool.$inferSelect
/** New 全局模型池条目的类型定义。 */
export type NewModelPool = typeof modelPool.$inferInsert

/** 分卷。 */
export const volume = pgTable('volume', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description'),
  status: varchar('status', { length: 20 }).notNull().default('planned'),
  // 1024 间隔插入；相邻值无间隙时按同组记录重排。
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('volume_novel_id_title_unique').on(table.novelId, table.title),
  uniqueIndex('volume_novel_id_id_unique').on(table.novelId, table.id),
  uniqueIndex('volume_novel_id_sort_order_unique').on(table.novelId, table.sortOrder),
  check('volume_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('volume_status_valid', sql`${table.status} in ('planned', 'writing', 'completed')`),
  check('volume_sort_order_nonnegative', sql`${table.sortOrder} >= 0`)
])

/** 分卷的类型定义。 */
export type Volume = typeof volume.$inferSelect
/** New 分卷的类型定义。 */
export type NewVolume = typeof volume.$inferInsert

/** 章节。 */
export const chapter = pgTable('chapter', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  summary: text('summary').notNull().default(''),
  content: text('content').notNull().default(''),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  // 高频统计缓存；由服务层按正文计算后写入，并同步维护 novel 汇总。
  wordCount: integer('word_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('chapter_novel_id_id_unique').on(table.novelId, table.id),
  index('chapter_novel_id_idx').on(table.novelId),
  check('chapter_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('chapter_status_valid', sql`${table.status} in ('canon', 'draft', 'review', 'planned')`),
  check('chapter_word_count_nonnegative', sql`${table.wordCount} >= 0`)
])

/** 章节的类型定义。 */
export type Chapter = typeof chapter.$inferSelect
/** New 章节的类型定义。 */
export type NewChapter = typeof chapter.$inferInsert

/** 章节 分卷。 */
export const chapterVolume = pgTable('chapter_volume', {
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  chapterId: integer('chapter_id').notNull(),
  volumeId: integer('volume_id').notNull(),
  // 卷内章节排序，1024 间隔插入；间隙耗尽时重排同卷章节。
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.volumeId] }),
  uniqueIndex('chapter_volume_chapter_id_unique').on(table.chapterId),
  uniqueIndex('chapter_volume_volume_id_sort_order_unique').on(table.volumeId, table.sortOrder),
  foreignKey({
    name: 'chapter_volume_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('cascade'),
  foreignKey({
    name: 'chapter_volume_novel_volume_fk',
    columns: [table.novelId, table.volumeId],
    foreignColumns: [volume.novelId, volume.id]
  }).onDelete('restrict'),
  check('chapter_volume_sort_order_nonnegative', sql`${table.sortOrder} >= 0`)
])

/** 章节 分卷的类型定义。 */
export type ChapterVolume = typeof chapterVolume.$inferSelect
/** New 章节 分卷的类型定义。 */
export type NewChapterVolume = typeof chapterVolume.$inferInsert

/** 层级。 */
export const level = pgTable('level', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  level: integer('level').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('level_novel_id_level_unique').on(table.novelId, table.level),
  uniqueIndex('level_novel_id_id_unique').on(table.novelId, table.id),
  check('level_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

/** 层级的类型定义。 */
export type Level = typeof level.$inferSelect
/** New 层级的类型定义。 */
export type NewLevel = typeof level.$inferInsert

/** 节点类型。 */
export const nodeType = pgTable('node_type', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  type: varchar('type').notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  icon: varchar('icon', { length: 100 }),
  color: varchar('color', { length: 20 }),
  fields: jsonb('fields').$type<NodeTypeField[]>().notNull().default(sql`'[]'::jsonb`),
  // 节点类型排序，1024 间隔插入；间隙耗尽时重排同类型组。
  sortOrder: integer('sort_order').notNull().default(0),
  meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('node_type_novel_id_type_unique').on(table.novelId, table.type),
  uniqueIndex('node_type_novel_id_id_unique').on(table.novelId, table.id),
  uniqueIndex('node_type_novel_id_sort_order_unique').on(table.novelId, table.sortOrder),
  check('node_type_type_format', sql`${table.type} ~ '^[a-z0-9]+$'`),
  check('node_type_name_not_blank', sql`btrim(${table.name}) <> ''`),
  check('node_type_color_valid', sql`${table.color} is null or ${table.color} in ('primary', 'secondary', 'info', 'success', 'warning', 'error', 'neutral')`),
  check('node_type_sort_order_nonnegative', sql`${table.sortOrder} >= 0`)
])

/** 节点 类型的类型定义。 */
export type NodeType = typeof nodeType.$inferSelect
/** New 节点 类型的类型定义。 */
export type NewNodeType = typeof nodeType.$inferInsert

/** 节点。 */
export const node = pgTable('node', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  nodeTypeId: integer('node_type_id').notNull(),
  // 删除层级时由服务层事务先删除该层级的节点；数据库保持 RESTRICT 防止误删。
  levelId: integer('level_id').notNull(),
  name: varchar('name', { length: 200 }).notNull(),
  description: text('description'),
  data: jsonb('data').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('node_novel_id_id_unique').on(table.novelId, table.id),
  index('node_novel_id_idx').on(table.novelId),
  index('node_node_type_id_idx').on(table.nodeTypeId),
  index('node_level_id_idx').on(table.levelId),
  foreignKey({
    name: 'node_novel_node_type_fk',
    columns: [table.novelId, table.nodeTypeId],
    foreignColumns: [nodeType.novelId, nodeType.id]
  }).onDelete('restrict'),
  foreignKey({
    name: 'node_novel_level_fk',
    columns: [table.novelId, table.levelId],
    foreignColumns: [level.novelId, level.id]
  }).onDelete('restrict'),
  check('node_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

/** 节点的类型定义。 */
export type Node = typeof node.$inferSelect
/** New 节点的类型定义。 */
export type NewNode = typeof node.$inferInsert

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

/** 章节 向量的类型定义。 */
export type ChapterEmbedding = typeof chapterEmbedding.$inferSelect
/** New 章节 向量的类型定义。 */
export type NewChapterEmbedding = typeof chapterEmbedding.$inferInsert

/** 节点 向量。 */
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

/** 节点 向量的类型定义。 */
export type NodeEmbedding = typeof nodeEmbedding.$inferSelect
/** New 节点 向量的类型定义。 */
export type NewNodeEmbedding = typeof nodeEmbedding.$inferInsert

/** 章节 节点 关系。 */
export const chapterNodeRelation = pgTable('chapter_node_relation', {
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  chapterId: integer('chapter_id').notNull(),
  nodeId: integer('node_id').notNull(),
  relation: varchar('relation', { length: 100 }).notNull().default('关联'),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.nodeId] }),
  index('chapter_node_relation_node_id_idx').on(table.nodeId),
  foreignKey({
    name: 'chapter_node_relation_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('cascade'),
  foreignKey({
    name: 'chapter_node_relation_novel_node_fk',
    columns: [table.novelId, table.nodeId],
    foreignColumns: [node.novelId, node.id]
  }).onDelete('cascade')
])

/** 章节 节点 关系的类型定义。 */
export type ChapterNodeRelation = typeof chapterNodeRelation.$inferSelect
/** New 章节 节点 关系的类型定义。 */
export type NewChapterNodeRelation = typeof chapterNodeRelation.$inferInsert

/** 只保存手动选择的前文章节；紧邻上一章按阅读顺序派生，不写入该表。 */
export const chapterPrevious = pgTable('chapter_previous', {
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  chapterId: integer('chapter_id').notNull(),
  previousChapterId: integer('previous_chapter_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.previousChapterId] }),
  index('chapter_previous_previous_chapter_id_idx').on(table.previousChapterId),
  foreignKey({
    name: 'chapter_previous_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('cascade'),
  foreignKey({
    name: 'chapter_previous_novel_previous_chapter_fk',
    columns: [table.novelId, table.previousChapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('cascade'),
  check('chapter_previous_not_self', sql`${table.chapterId} <> ${table.previousChapterId}`)
])

/** 章节 前文的类型定义。 */
export type ChapterPrevious = typeof chapterPrevious.$inferSelect
/** New 章节 前文的类型定义。 */
export type NewChapterPrevious = typeof chapterPrevious.$inferInsert

/** 校验 规则。 */
export const validationRule = pgTable('validation_rule', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 200 }).notNull(),
  description: text('description').notNull().default(''),
  instruction: text('instruction').notNull(),
  severity: varchar('severity', { length: 20 }).notNull().default('warning'),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('validation_rule_novel_id_id_unique').on(table.novelId, table.id),
  index('validation_rule_novel_id_idx').on(table.novelId),
  check('validation_rule_name_not_blank', sql`btrim(${table.name}) <> ''`),
  check('validation_rule_instruction_not_blank', sql`btrim(${table.instruction}) <> ''`),
  check('validation_rule_severity_valid', sql`${table.severity} in ('blocker', 'warning', 'suggestion')`)
])

/** 校验 规则的类型定义。 */
export type ValidationRule = typeof validationRule.$inferSelect
/** New 校验 规则的类型定义。 */
export type NewValidationRule = typeof validationRule.$inferInsert

/** 章节 规则 关系。 */
export const chapterRuleRelation = pgTable('chapter_rule_relation', {
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  chapterId: integer('chapter_id').notNull(),
  ruleId: integer('rule_id').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.ruleId] }),
  index('chapter_rule_relation_rule_id_idx').on(table.ruleId),
  foreignKey({
    name: 'chapter_rule_relation_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('cascade'),
  foreignKey({
    name: 'chapter_rule_relation_novel_rule_fk',
    columns: [table.novelId, table.ruleId],
    foreignColumns: [validationRule.novelId, validationRule.id]
  }).onDelete('cascade')
])

/** 章节 规则 关系的类型定义。 */
export type ChapterRuleRelation = typeof chapterRuleRelation.$inferSelect
/** New 章节 规则 关系的类型定义。 */
export type NewChapterRuleRelation = typeof chapterRuleRelation.$inferInsert

/** 目标由用户写入；自身作为规划者队列，由全局模型池按状态领取。 */
export const goal = pgTable('goal', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  chapterId: integer('chapter_id').references(() => chapter.id, { onDelete: 'set null' }),
  // 模型快照在模型池领取目标时写入；排队阶段为空。
  model: varchar('model', { length: 200 }),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('goal_novel_id_id_unique').on(table.novelId, table.id),
  index('goal_novel_id_idx').on(table.novelId),
  index('goal_chapter_id_idx').on(table.chapterId),
  index('goal_status_idx').on(table.status),
  index('goal_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'goal_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('goal_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('goal_description_not_blank', sql`btrim(${table.description}) <> ''`),
  check('goal_model_not_blank', sql`${table.model} is null or btrim(${table.model}) <> ''`),
  check('goal_status_valid', sql`${table.status} in ('queued', 'running', 'blocked', 'paused', 'cancelled', 'done', 'failed')`),
  check('goal_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`)
])

/** 工单的类型定义。 */
export type Goal = typeof goal.$inferSelect
/** New 工单的类型定义。 */
export type NewGoal = typeof goal.$inferInsert

/** 工作流、审批与调用日志表；运行时任务写入数据库。 */
export const task = pgTable('task', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  goalId: integer('goal_id').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  // 模型快照在模型池领取任务时写入；排队阶段为空。
  model: varchar('model', { length: 200 }),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  progress: integer('progress'),
  brief: text('brief').notNull().default(''),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('task_novel_id_idx').on(table.novelId),
  index('task_novel_goal_idx').on(table.novelId, table.goalId),
  index('task_status_idx').on(table.status, table.createdAt),
  index('task_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'task_novel_goal_fk',
    columns: [table.novelId, table.goalId],
    foreignColumns: [goal.novelId, goal.id]
  }).onDelete('restrict'),
  foreignKey({
    name: 'task_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('task_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('task_model_not_blank', sql`${table.model} is null or btrim(${table.model}) <> ''`),
  check('task_status_valid', sql`${table.status} in ('queued', 'running', 'blocked', 'paused', 'cancelled', 'done', 'failed')`),
  check('task_progress_valid', sql`${table.progress} is null or (${table.progress} >= 0 and ${table.progress} <= 100)`),
  check('task_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`)
])

/** 任务的类型定义。 */
export type Task = typeof task.$inferSelect
/** New 任务的类型定义。 */
export type NewTask = typeof task.$inferInsert

/** 审批；自身作为检查者队列，检查通过后进入用户审批队列。 */
export const approval = pgTable('approval', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  taskId: varchar('task_id', { length: 64 }).notNull().references(() => task.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 30 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull().default(''),
  source: varchar('source', { length: 200 }).notNull().default(''),
  risk: varchar('risk', { length: 20 }).notNull().default('low'),
  evidence: text('evidence').notNull().default(''),
  diff: jsonb('diff').$type<NodeField[]>().notNull().default(sql`'[]'::jsonb`),
  // 模型快照在模型池领取审批时写入；排队阶段为空。
  model: varchar('model', { length: 200 }),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  review: text('review').notNull().default(''),
  checkedAt: timestamp('checked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('approval_novel_id_idx').on(table.novelId),
  index('approval_task_id_idx').on(table.taskId),
  index('approval_status_idx').on(table.status),
  index('approval_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'approval_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('approval_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('approval_kind_valid', sql`${table.kind} in ('setting_change', 'chapter_submit', 'new_node', 'state_extraction')`),
  check('approval_risk_valid', sql`${table.risk} in ('low', 'medium', 'high')`),
  check('approval_model_not_blank', sql`${table.model} is null or btrim(${table.model}) <> ''`),
  check('approval_status_valid', sql`${table.status} in ('queued', 'running', 'blocked', 'changes_requested', 'pending', 'approved', 'rejected')`),
  check('approval_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`)
])

/** 审批的类型定义。 */
export type Approval = typeof approval.$inferSelect
/** New 审批的类型定义。 */
export type NewApproval = typeof approval.$inferInsert

/** 规划者调用日志；以 goal_id 绑定处理对象。 */
export const plannerCallLog = pgTable('planner_call_log', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  goalId: integer('goal_id').notNull(),
  model: varchar('model', { length: 200 }).notNull(),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('planner_call_log_novel_id_idx').on(table.novelId),
  index('planner_call_log_goal_id_idx').on(table.goalId),
  index('planner_call_log_created_at_idx').on(table.createdAt),
  index('planner_call_log_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'planner_call_log_novel_goal_fk',
    columns: [table.novelId, table.goalId],
    foreignColumns: [goal.novelId, goal.id]
  }).onDelete('cascade'),
  foreignKey({
    name: 'planner_call_log_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('planner_call_log_model_not_blank', sql`btrim(${table.model}) <> ''`),
  check('planner_call_log_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`),
  check('planner_call_log_input_tokens_nonnegative', sql`${table.inputTokens} >= 0`),
  check('planner_call_log_output_tokens_nonnegative', sql`${table.outputTokens} >= 0`),
  check('planner_call_log_latency_nonnegative', sql`${table.latencyMs} >= 0`)
])

/** 规划者调用日志的类型定义。 */
export type PlannerCallLog = typeof plannerCallLog.$inferSelect
/** New 规划者调用日志的类型定义。 */
export type NewPlannerCallLog = typeof plannerCallLog.$inferInsert

/** 执行者调用日志；以 task_id 绑定处理对象。 */
export const workerCallLog = pgTable('worker_call_log', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  taskId: varchar('task_id', { length: 64 }).notNull().references(() => task.id, { onDelete: 'cascade' }),
  model: varchar('model', { length: 200 }).notNull(),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('worker_call_log_novel_id_idx').on(table.novelId),
  index('worker_call_log_task_id_idx').on(table.taskId),
  index('worker_call_log_created_at_idx').on(table.createdAt),
  index('worker_call_log_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'worker_call_log_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('worker_call_log_model_not_blank', sql`btrim(${table.model}) <> ''`),
  check('worker_call_log_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`),
  check('worker_call_log_input_tokens_nonnegative', sql`${table.inputTokens} >= 0`),
  check('worker_call_log_output_tokens_nonnegative', sql`${table.outputTokens} >= 0`),
  check('worker_call_log_latency_nonnegative', sql`${table.latencyMs} >= 0`)
])

/** 执行者调用日志的类型定义。 */
export type WorkerCallLog = typeof workerCallLog.$inferSelect
/** New 执行者调用日志的类型定义。 */
export type NewWorkerCallLog = typeof workerCallLog.$inferInsert

/** 检查者调用日志；以 approval_id 绑定处理对象。 */
export const checkerCallLog = pgTable('checker_call_log', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  approvalId: varchar('approval_id', { length: 64 }).notNull().references(() => approval.id, { onDelete: 'cascade' }),
  model: varchar('model', { length: 200 }).notNull(),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('checker_call_log_novel_id_idx').on(table.novelId),
  index('checker_call_log_approval_id_idx').on(table.approvalId),
  index('checker_call_log_created_at_idx').on(table.createdAt),
  index('checker_call_log_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'checker_call_log_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('checker_call_log_model_not_blank', sql`btrim(${table.model}) <> ''`),
  check('checker_call_log_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`),
  check('checker_call_log_input_tokens_nonnegative', sql`${table.inputTokens} >= 0`),
  check('checker_call_log_output_tokens_nonnegative', sql`${table.outputTokens} >= 0`),
  check('checker_call_log_latency_nonnegative', sql`${table.latencyMs} >= 0`)
])

/** 检查者调用日志的类型定义。 */
export type CheckerCallLog = typeof checkerCallLog.$inferSelect
/** New 检查者调用日志的类型定义。 */
export type NewCheckerCallLog = typeof checkerCallLog.$inferInsert
