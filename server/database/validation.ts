/** 定义服务端请求参数的校验规则。 */
import { z } from 'zod'
import {
  NODE_FIELD_TYPES,
  NODE_TYPE_ICONS,
  PROJECT_GENRES,
  PROJECT_STATUSES,
  SEMANTIC_COLORS
} from '../../app/types/enums'

const intColumn = z.number().int().nonnegative().max(2147483647)
const signedIntColumn = z.number().int().min(-2147483648).max(2147483647)
const tagList = z.array(z.string())
const metadata = z.record(z.string(), z.unknown())
const status = z.enum(PROJECT_STATUSES)
const title = z.string().max(200).refine(value => value.trim().length > 0, 'title 不能为空')
const levelName = z.string().max(100).refine(value => value.trim().length > 0, 'name 不能为空')

/** 小说 校验结构。 */
export const novelSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  title,
  coverUrl: z.string().nullable(),
  summary: z.string().nullable(),
  genre: z.enum(PROJECT_GENRES).nullable(),
  tags: tagList,
  meta: metadata,
  status,
  targetWords: intColumn,
  wordCount: intColumn,
  chapterCount: intColumn,
  createdAt: z.date(),
  updatedAt: z.date()
})

/** 小说 Create 校验结构。 */
export const novelCreateSchema = z.object({
  title,
  coverUrl: z.string().nullish(),
  summary: z.string().nullish(),
  genre: z.enum(PROJECT_GENRES).nullish(),
  tags: tagList.default([]),
  meta: metadata.default({}),
  status: status.default('draft'),
  targetWords: intColumn.default(0),
  wordCount: intColumn.default(0),
  chapterCount: intColumn.default(0)
})

/** 小说 Update 校验结构。 */
export const novelUpdateSchema = z.object({
  title,
  coverUrl: z.string().nullish(),
  summary: z.string().nullish(),
  genre: z.enum(PROJECT_GENRES).nullish(),
  tags: tagList,
  meta: metadata,
  status,
  targetWords: intColumn,
  wordCount: intColumn,
  chapterCount: intColumn
}).partial()

/** 小说 输出的类型定义。 */
export type NovelOutput = z.infer<typeof novelSchema>
/** 小说 Create 输入的类型定义。 */
export type NovelCreateInput = z.input<typeof novelCreateSchema>
/** 小说 Update 输入的类型定义。 */
export type NovelUpdateInput = z.input<typeof novelUpdateSchema>

/** 层级 校验结构。 */
export const levelSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  novelId: z.number().int().positive().max(2147483647),
  name: levelName,
  description: z.string().nullable(),
  level: signedIntColumn,
  createdAt: z.date(),
  updatedAt: z.date()
})

/** 层级 Create 校验结构。 */
export const levelCreateSchema = z.object({
  novelId: z.number().int().positive().max(2147483647),
  name: levelName,
  description: z.string().nullish(),
  level: signedIntColumn
})

/** 层级 Update 校验结构。 */
export const levelUpdateSchema = z.object({
  name: levelName,
  description: z.string().nullish(),
  level: signedIntColumn
}).partial()

/** 层级 输出的类型定义。 */
export type LevelOutput = z.infer<typeof levelSchema>
/** 层级 Create 输入的类型定义。 */
export type LevelCreateInput = z.input<typeof levelCreateSchema>
/** 层级 Update 输入的类型定义。 */
export type LevelUpdateInput = z.input<typeof levelUpdateSchema>

/** 节点 字段 类型 校验结构。 */
export const nodeFieldTypeSchema = z.enum(NODE_FIELD_TYPES)
/** 节点 字段 类型的类型定义。 */
export type NodeFieldType = z.infer<typeof nodeFieldTypeSchema>

/** 处理节点 字段 值 校验结构。
 * @param type - 类型
 * @param options - 选项
 */
function nodeFieldValueSchema(type: NodeFieldType, options?: string[]): z.ZodType {
  switch (type) {
    case 'string':
    case 'text':
      return z.string()
    case 'number':
      return z.number()
    case 'boolean':
      return z.boolean()
    case 'date':
      return z.string().refine(value => !Number.isNaN(Date.parse(value)), '不是有效的日期时间字符串')
    case 'enum': {
      if (!options?.length) {
        return z.never()
      }
      return z.enum(options as [string, ...string[]])
    }
    case 'json':
      return z.json()
  }
}

/** 节点 类型 字段 校验结构。 */
export const nodeTypeFieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]*$/, 'key 只能包含小写字母、数字和下划线，且以字母开头'),
  label: z.string().max(100).refine(value => value.trim().length > 0, 'label 不能为空'),
  type: nodeFieldTypeSchema,
  required: z.boolean().default(false),
  default: z.unknown().optional(),
  options: z.array(z.string().min(1)).optional(),
  description: z.string().optional()
}).superRefine((field, ctx) => {
  if (field.type === 'enum') {
    if (!field.options?.length) {
      ctx.addIssue({ code: 'custom', message: 'enum 字段需要非空 options', path: ['options'] })
      return
    }
    if (field.default !== undefined && (typeof field.default !== 'string' || !field.options.includes(field.default))) {
      ctx.addIssue({ code: 'custom', message: 'enum 字段的默认值必须在 options 中', path: ['default'] })
    }
    return
  }
  if (field.default !== undefined) {
    const result = nodeFieldValueSchema(field.type, field.options).safeParse(field.default)
    if (!result.success) {
      ctx.addIssue({ code: 'custom', message: '默认值与字段类型不匹配', path: ['default'] })
    }
  }
})

/** 节点 类型 字段列表 校验结构。 */
export const nodeTypeFieldsSchema = z.array(nodeTypeFieldSchema).superRefine((fields, ctx) => {
  const keys = new Set<string>()
  fields.forEach((field, index) => {
    if (keys.has(field.key)) {
      ctx.addIssue({ code: 'custom', message: `字段 key 重复: ${field.key}`, path: [index, 'key'] })
    }
    keys.add(field.key)
  })
})

/** 节点 类型 字段的类型定义。 */
export type NodeTypeField = z.infer<typeof nodeTypeFieldSchema>

const nodeTypeName = z.string().max(100).refine(value => value.trim().length > 0, 'name 不能为空')
const nodeTypeKey = z.string().min(1).regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字')

/** 节点 类型 校验结构。 */
export const nodeTypeSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  novelId: z.number().int().positive().max(2147483647),
  type: nodeTypeKey,
  name: nodeTypeName,
  description: z.string().nullable(),
  icon: z.enum(NODE_TYPE_ICONS).nullable(),
  color: z.enum(SEMANTIC_COLORS).nullable(),
  fields: nodeTypeFieldsSchema,
  sortOrder: signedIntColumn,
  meta: metadata,
  createdAt: z.date(),
  updatedAt: z.date()
})

/** 节点 类型 Create 校验结构。 */
export const nodeTypeCreateSchema = z.object({
  novelId: z.number().int().positive().max(2147483647),
  type: nodeTypeKey,
  name: nodeTypeName,
  description: z.string().nullish(),
  icon: z.enum(NODE_TYPE_ICONS).nullish(),
  color: z.enum(SEMANTIC_COLORS).nullish(),
  fields: nodeTypeFieldsSchema.default([]),
  sortOrder: signedIntColumn.default(0),
  meta: metadata.default({})
})

/** 节点 类型 Update 校验结构。 */
export const nodeTypeUpdateSchema = z.object({
  type: nodeTypeKey,
  name: nodeTypeName,
  description: z.string().nullish(),
  icon: z.enum(NODE_TYPE_ICONS).nullish(),
  color: z.enum(SEMANTIC_COLORS).nullish(),
  fields: nodeTypeFieldsSchema,
  sortOrder: signedIntColumn,
  meta: metadata
}).partial()

/** 节点 类型 输出的类型定义。 */
export type NodeTypeOutput = z.infer<typeof nodeTypeSchema>
/** 节点 类型 Create 输入的类型定义。 */
export type NodeTypeCreateInput = z.input<typeof nodeTypeCreateSchema>
/** 节点 类型 Update 输入的类型定义。 */
export type NodeTypeUpdateInput = z.input<typeof nodeTypeUpdateSchema>

const nodeName = z.string().max(200).refine(value => value.trim().length > 0, 'name 不能为空')

/** 节点 校验结构。 */
export const nodeSchema = z.object({
  id: z.number().int().positive().max(2147483647),
  novelId: z.number().int().positive().max(2147483647),
  nodeTypeId: z.number().int().positive().max(2147483647),
  levelId: z.number().int().positive().max(2147483647),
  name: nodeName,
  description: z.string().nullable(),
  data: metadata,
  meta: metadata,
  createdAt: z.date(),
  updatedAt: z.date()
})

/** 节点 Create 校验结构。 */
export const nodeCreateSchema = z.object({
  novelId: z.number().int().positive().max(2147483647),
  nodeTypeId: z.number().int().positive().max(2147483647),
  levelId: z.number().int().positive().max(2147483647),
  name: nodeName,
  description: z.string().nullish(),
  data: metadata.default({}),
  meta: metadata.default({})
})

/** 节点 Update 校验结构。 */
export const nodeUpdateSchema = z.object({
  nodeTypeId: z.number().int().positive().max(2147483647),
  levelId: z.number().int().positive().max(2147483647),
  name: nodeName,
  description: z.string().nullish(),
  data: metadata,
  meta: metadata
}).partial()

/** 节点 输出的类型定义。 */
export type NodeOutput = z.infer<typeof nodeSchema>
/** 节点 Create 输入的类型定义。 */
export type NodeCreateInput = z.input<typeof nodeCreateSchema>
/** 节点 Update 输入的类型定义。 */
export type NodeUpdateInput = z.input<typeof nodeUpdateSchema>

/** 创建节点 数据 校验结构。
 * @param fields - 字段列表
 */
export function createNodeDataSchema(fields: NodeTypeField[]) {
  const shape: Record<string, z.ZodType> = {}
  for (const field of fields) {
    let valueSchema = nodeFieldValueSchema(field.type, field.options)
    if (!field.required) {
      valueSchema = valueSchema.optional()
    }
    if (field.default !== undefined) {
      valueSchema = valueSchema.default(field.default)
    }
    shape[field.key] = valueSchema
  }
  return z.strictObject(shape)
}

/** 处理validate 节点 数据。
 * @param fields - 字段列表
 * @param data - 数据
 */
export function validateNodeData(fields: NodeTypeField[], data: unknown) {
  return createNodeDataSchema(fields).safeParse(data)
}
