/** 定义作品、分卷、章节、设定与校验规则相关表。 */
import { sql } from 'drizzle-orm'
import { boolean, check, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import {
  CHAPTER_STATUSES,
  NOVEL_COVERS,
  NOVEL_STATUSES,
  SEMANTIC_COLORS,
  VALIDATION_RULE_SEVERITIES,
  VOLUME_STATUSES
} from '../../../shared/types/enums.ts'
import type { NodeTypeField } from '../../../shared/types/domain.ts'
import { enumSqlValues } from './checks.ts'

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
  check('novel_cover_valid', sql`${table.cover} in (${enumSqlValues(NOVEL_COVERS)})`),
  check('novel_status_valid', sql`${table.status} in (${enumSqlValues(NOVEL_STATUSES)})`),
  check('novel_target_words_nonnegative', sql`${table.targetWords} >= 0`),
  check('novel_word_count_nonnegative', sql`${table.wordCount} >= 0`),
  check('novel_chapter_count_nonnegative', sql`${table.chapterCount} >= 0`)
])

/** 小说行。 */
export type NovelRow = typeof novel.$inferSelect
/** 新建小说行。 */
export type NovelInsertRow = typeof novel.$inferInsert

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
  check('volume_status_valid', sql`${table.status} in (${enumSqlValues(VOLUME_STATUSES)})`),
  check('volume_sort_order_nonnegative', sql`${table.sortOrder} >= 0`)
])

/** 分卷行。 */
export type VolumeRow = typeof volume.$inferSelect
/** 新建分卷行。 */
export type VolumeInsertRow = typeof volume.$inferInsert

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
  check('chapter_status_valid', sql`${table.status} in (${enumSqlValues(CHAPTER_STATUSES)})`),
  check('chapter_word_count_nonnegative', sql`${table.wordCount} >= 0`)
])

/** 章节行。 */
export type ChapterRow = typeof chapter.$inferSelect
/** 新建章节行。 */
export type ChapterInsertRow = typeof chapter.$inferInsert

/** 章节与分卷的归属关系。 */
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

/** 章节与分卷归属关系行。 */
export type ChapterVolumeRow = typeof chapterVolume.$inferSelect
/** 新建章节与分卷归属关系行。 */
export type ChapterVolumeInsertRow = typeof chapterVolume.$inferInsert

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

/** 层级行。 */
export type LevelRow = typeof level.$inferSelect
/** 新建层级行。 */
export type LevelInsertRow = typeof level.$inferInsert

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
  check('node_type_color_valid', sql`${table.color} is null or ${table.color} in (${enumSqlValues(SEMANTIC_COLORS)})`),
  check('node_type_sort_order_nonnegative', sql`${table.sortOrder} >= 0`)
])

/** 节点类型行。 */
export type NodeTypeRow = typeof nodeType.$inferSelect
/** 新建节点类型行。 */
export type NodeTypeInsertRow = typeof nodeType.$inferInsert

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

/** 节点行。 */
export type NodeRow = typeof node.$inferSelect
/** 新建节点行。 */
export type NodeInsertRow = typeof node.$inferInsert

/** 章节与节点的关联关系。 */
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

/** 章节与节点关联关系行。 */
export type ChapterNodeRelationRow = typeof chapterNodeRelation.$inferSelect
/** 新建章节与节点关联关系行。 */
export type ChapterNodeRelationInsertRow = typeof chapterNodeRelation.$inferInsert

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

/** 前文章节关系行。 */
export type ChapterPreviousRow = typeof chapterPrevious.$inferSelect
/** 新建前文章节关系行。 */
export type ChapterPreviousInsertRow = typeof chapterPrevious.$inferInsert

/** 校验规则。 */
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
  check('validation_rule_severity_valid', sql`${table.severity} in (${enumSqlValues(VALIDATION_RULE_SEVERITIES)})`)
])

/** 校验规则行。 */
export type ValidationRuleRow = typeof validationRule.$inferSelect
/** 新建校验规则行。 */
export type ValidationRuleInsertRow = typeof validationRule.$inferInsert

/** 章节与校验规则的覆盖关系。 */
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

/** 章节与校验规则覆盖关系行。 */
export type ChapterRuleRelationRow = typeof chapterRuleRelation.$inferSelect
/** 新建章节与校验规则覆盖关系行。 */
export type ChapterRuleRelationInsertRow = typeof chapterRuleRelation.$inferInsert
