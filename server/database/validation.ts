import { z } from 'zod'

const intColumn = z.number().int().nonnegative().max(2147483647)
const tagList = z.array(z.string())
const metadata = z.record(z.string(), z.unknown())
const status = z.string().min(1).max(20)
const title = z.string().max(200).refine(value => value.trim().length > 0, 'title 不能为空')

export const novelSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  title,
  coverUrl: z.string().nullable(),
  summary: z.string().nullable(),
  genre: z.string().max(50).nullable(),
  tags: tagList,
  meta: metadata,
  status,
  targetWords: intColumn,
  wordCount: intColumn,
  chapterCount: intColumn,
  createdAt: z.date(),
  updatedAt: z.date()
})

export const novelCreateSchema = z.object({
  title,
  coverUrl: z.string().nullish(),
  summary: z.string().nullish(),
  genre: z.string().max(50).nullish(),
  tags: tagList.default([]),
  meta: metadata.default({}),
  status: status.default('draft'),
  targetWords: intColumn.default(0),
  wordCount: intColumn.default(0),
  chapterCount: intColumn.default(0)
})

export const novelUpdateSchema = z.object({
  title,
  coverUrl: z.string().nullish(),
  summary: z.string().nullish(),
  genre: z.string().max(50).nullish(),
  tags: tagList,
  meta: metadata,
  status,
  targetWords: intColumn,
  wordCount: intColumn,
  chapterCount: intColumn
}).partial()

export type NovelOutput = z.infer<typeof novelSchema>
export type NovelCreateInput = z.input<typeof novelCreateSchema>
export type NovelUpdateInput = z.input<typeof novelUpdateSchema>
