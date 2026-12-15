import { z } from 'zod'

const intColumn = z.number().int().nonnegative().max(2147483647)
const signedIntColumn = z.number().int().min(-2147483648).max(2147483647)
const tagList = z.array(z.string())
const metadata = z.record(z.string(), z.unknown())
const status = z.string().min(1).max(20)
const title = z.string().max(200).refine(value => value.trim().length > 0, 'title 不能为空')
const levelName = z.string().max(100).refine(value => value.trim().length > 0, 'name 不能为空')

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

export const levelSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  novelId: z.number().int().positive().max(2147483647),
  name: levelName,
  description: z.string().nullable(),
  level: signedIntColumn,
  createdAt: z.date(),
  updatedAt: z.date()
})

export const levelCreateSchema = z.object({
  novelId: z.number().int().positive().max(2147483647),
  name: levelName,
  description: z.string().nullish(),
  level: signedIntColumn
})

export const levelUpdateSchema = z.object({
  name: levelName,
  description: z.string().nullish(),
  level: signedIntColumn
}).partial()

export type LevelOutput = z.infer<typeof levelSchema>
export type LevelCreateInput = z.input<typeof levelCreateSchema>
export type LevelUpdateInput = z.input<typeof levelUpdateSchema>

const nodeTypeName = z.string().max(100).refine(value => value.trim().length > 0, 'name 不能为空')
const nodeTypeKey = z.string().min(1).regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字')

export const nodeTypeSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  novelId: z.number().int().positive().max(2147483647),
  type: nodeTypeKey,
  name: nodeTypeName,
  description: z.string().nullable(),
  icon: z.string().max(100).nullable(),
  color: z.string().max(20).nullable(),
  fields: z.array(z.unknown()),
  sortOrder: signedIntColumn,
  meta: metadata,
  createdAt: z.date(),
  updatedAt: z.date()
})

export const nodeTypeCreateSchema = z.object({
  novelId: z.number().int().positive().max(2147483647),
  type: nodeTypeKey,
  name: nodeTypeName,
  description: z.string().nullish(),
  icon: z.string().max(100).nullish(),
  color: z.string().max(20).nullish(),
  fields: z.array(z.unknown()).default([]),
  sortOrder: signedIntColumn.default(0),
  meta: metadata.default({})
})

export const nodeTypeUpdateSchema = z.object({
  type: nodeTypeKey,
  name: nodeTypeName,
  description: z.string().nullish(),
  icon: z.string().max(100).nullish(),
  color: z.string().max(20).nullish(),
  fields: z.array(z.unknown()),
  sortOrder: signedIntColumn,
  meta: metadata
}).partial()

export type NodeTypeOutput = z.infer<typeof nodeTypeSchema>
export type NodeTypeCreateInput = z.input<typeof nodeTypeCreateSchema>
export type NodeTypeUpdateInput = z.input<typeof nodeTypeUpdateSchema>
