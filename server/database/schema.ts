import { sql } from 'drizzle-orm'
import { check, integer, jsonb, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core'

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
