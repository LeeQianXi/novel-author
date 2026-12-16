import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import type { NodeTypeField } from './validation'

export const novel = pgTable('novel', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  title: varchar('title', { length: 200 }).notNull(),
  coverUrl: text('cover_url'),
  summary: text('summary'),
  genre: varchar('genre', { length: 50 }),
  tags: jsonb('tags').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  targetWords: integer('target_words').notNull().default(0),
  wordCount: integer('word_count').notNull().default(0),
  chapterCount: integer('chapter_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('novel_title_not_blank', sql`btrim(${table.title}) <> ''`)
])

export type Novel = typeof novel.$inferSelect
export type NewNovel = typeof novel.$inferInsert

export const volume = pgTable('volume', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description'),
  status: varchar('status', { length: 20 }).notNull().default('planned'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('volume_novel_id_title_unique').on(table.novelId, table.title),
  index('volume_novel_id_sort_order_idx').on(table.novelId, table.sortOrder),
  check('volume_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('volume_status_valid', sql`${table.status} in ('planned', 'writing', 'completed')`)
])

export type Volume = typeof volume.$inferSelect
export type NewVolume = typeof volume.$inferInsert

export const chapter = pgTable('chapter', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  summary: text('summary').notNull().default(''),
  content: text('content').notNull().default(''),
  status: varchar('status', { length: 20 }).notNull().default('draft'),
  wordCount: integer('word_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('chapter_novel_id_idx').on(table.novelId),
  check('chapter_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('chapter_status_valid', sql`${table.status} in ('canon', 'draft', 'review', 'planned')`),
  check('chapter_word_count_nonnegative', sql`${table.wordCount} >= 0`)
])

export type Chapter = typeof chapter.$inferSelect
export type NewChapter = typeof chapter.$inferInsert

export const chapterVolume = pgTable('chapter_volume', {
  chapterId: integer('chapter_id').notNull().references(() => chapter.id, { onDelete: 'cascade' }),
  volumeId: integer('volume_id').notNull().references(() => volume.id, { onDelete: 'restrict' }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.volumeId] }),
  index('chapter_volume_volume_id_sort_order_idx').on(table.volumeId, table.sortOrder),
  check('chapter_volume_sort_order_nonnegative', sql`${table.sortOrder} >= 0`)
])

export type ChapterVolume = typeof chapterVolume.$inferSelect
export type NewChapterVolume = typeof chapterVolume.$inferInsert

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
  check('level_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

export type Level = typeof level.$inferSelect
export type NewLevel = typeof level.$inferInsert

export const nodeType = pgTable('node_type', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  type: varchar('type').notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  icon: varchar('icon', { length: 100 }),
  color: varchar('color', { length: 20 }),
  fields: jsonb('fields').$type<NodeTypeField[]>().notNull().default(sql`'[]'::jsonb`),
  sortOrder: integer('sort_order').notNull().default(0),
  meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('node_type_novel_id_type_unique').on(table.novelId, table.type),
  check('node_type_type_format', sql`${table.type} ~ '^[a-z0-9]+$'`),
  check('node_type_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

export type NodeType = typeof nodeType.$inferSelect
export type NewNodeType = typeof nodeType.$inferInsert

export const node = pgTable('node', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  nodeTypeId: integer('node_type_id').notNull().references(() => nodeType.id, { onDelete: 'restrict' }),
  levelId: integer('level_id').notNull().references(() => level.id, { onDelete: 'restrict' }),
  name: varchar('name', { length: 200 }).notNull(),
  description: text('description'),
  data: jsonb('data').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('node_novel_id_idx').on(table.novelId),
  index('node_node_type_id_idx').on(table.nodeTypeId),
  index('node_level_id_idx').on(table.levelId),
  check('node_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

export type Node = typeof node.$inferSelect
export type NewNode = typeof node.$inferInsert

export const chapterNodeRelation = pgTable('chapter_node_relation', {
  chapterId: integer('chapter_id').notNull().references(() => chapter.id, { onDelete: 'cascade' }),
  nodeId: integer('node_id').notNull().references(() => node.id, { onDelete: 'cascade' }),
  relation: varchar('relation', { length: 100 }).notNull().default('关联'),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.nodeId] }),
  index('chapter_node_relation_node_id_idx').on(table.nodeId)
])

export type ChapterNodeRelation = typeof chapterNodeRelation.$inferSelect
export type NewChapterNodeRelation = typeof chapterNodeRelation.$inferInsert

// 只保存手动选择的前文章节；紧邻上一章按阅读顺序派生，不写入该表。
export const chapterPrevious = pgTable('chapter_previous', {
  chapterId: integer('chapter_id').notNull().references(() => chapter.id, { onDelete: 'cascade' }),
  previousChapterId: integer('previous_chapter_id').notNull().references(() => chapter.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.previousChapterId] }),
  index('chapter_previous_previous_chapter_id_idx').on(table.previousChapterId),
  check('chapter_previous_not_self', sql`${table.chapterId} <> ${table.previousChapterId}`)
])

export type ChapterPrevious = typeof chapterPrevious.$inferSelect
export type NewChapterPrevious = typeof chapterPrevious.$inferInsert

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
  index('validation_rule_novel_id_idx').on(table.novelId),
  check('validation_rule_name_not_blank', sql`btrim(${table.name}) <> ''`),
  check('validation_rule_instruction_not_blank', sql`btrim(${table.instruction}) <> ''`),
  check('validation_rule_severity_valid', sql`${table.severity} in ('blocker', 'warning', 'suggestion')`)
])

export type ValidationRule = typeof validationRule.$inferSelect
export type NewValidationRule = typeof validationRule.$inferInsert

export const chapterRuleRelation = pgTable('chapter_rule_relation', {
  chapterId: integer('chapter_id').notNull().references(() => chapter.id, { onDelete: 'cascade' }),
  ruleId: integer('rule_id').notNull().references(() => validationRule.id, { onDelete: 'cascade' }),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.chapterId, table.ruleId] }),
  index('chapter_rule_relation_rule_id_idx').on(table.ruleId)
])

export type ChapterRuleRelation = typeof chapterRuleRelation.$inferSelect
export type NewChapterRuleRelation = typeof chapterRuleRelation.$inferInsert
