/** 注册世界观节点类型与层级读取及节点新建、更新动作。 */
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../database/client.ts'
import { node, novel, task } from '../../database/schema.ts'

const READ_IDENTITIES = AGENT_IDENTITIES
const WRITE_IDENTITIES = ['worker'] as const
/** 用于动态组装节点字段数据 schema 的节点类型定义。 */
interface SchemaNodeType {
  /** 节点类型 ID。 */
  id: string
  /** 节点类型名称。 */
  name: string
  /** 字段定义。 */
  fields: NodeTypeField[]
}

/** 用于动态组装层级枚举 schema 的层级定义。 */
interface SchemaLevel {
  /** 层级 ID。 */
  id: string
  /** 层级名称。 */
  name: string
  /** 层级数值。 */
  level: number
}

/** 单次动作上下文中复用的动态 schema 数据。 */
interface ContextSchemaData {
  /** 节点类型定义。 */
  nodeTypes: SchemaNodeType[]
  /** 层级定义。 */
  levels: SchemaLevel[]
}

/** 新建节点动作输入。 */
interface CreateNodeActionInput {
  /** 节点类型 ID。 */
  nodeTypeId: string
  /** 层级 ID。 */
  levelId: string
  /** 节点名称。 */
  name: string
  /** 节点说明。 */
  description?: string | null
  /** 节点字段数据。 */
  data: Record<string, unknown>
}

/** 更新节点动作输入。 */
interface UpdateNodeActionInput {
  /** 节点 ID。 */
  nodeId: string
  /** 新的节点类型 ID。 */
  nodeTypeId?: string
  /** 新的层级 ID。 */
  levelId?: string
  /** 新的节点名称。 */
  name?: string
  /** 新的节点说明。 */
  description?: string | null
  /** 节点字段数据。 */
  data?: Record<string, unknown>
}

/** 确认当前动作绑定在仍处于运行中的任务上。 */
async function requireRunningTask(context: ActionContext): Promise<void> {
  if (!context.taskId) {
    throw new Error('当前没有任务')
  }
  const [row] = await db.select({ id: task.id }).from(task)
    .innerJoin(novel, eq(novel.id, task.novelId))
    .where(and(
      eq(novel.externalId, context.novelId),
      eq(task.id, context.taskId),
      eq(task.status, 'running')
    ))
    .limit(1)
  if (!row) {
    throw new Error('当前任务不在运行中')
  }
}

/** 读取并规范化节点类型字段定义。 */
function readNodeTypeFields(value: unknown): NodeTypeField[] {
  if (!Array.isArray(value)) return []
  const fields: NodeTypeField[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const field = item as Partial<NodeTypeField>
    if (typeof field.key !== 'string' || !field.key.trim()) continue
    if (typeof field.label !== 'string' || typeof field.type !== 'string') continue
    if (!NODE_FIELD_TYPES.includes(field.type as NodeFieldType)) continue
    fields.push({
      key: field.key,
      label: field.label,
      type: field.type as NodeFieldType,
      required: Boolean(field.required),
      default: field.default,
      options: Array.isArray(field.options) ? field.options.filter(option => typeof option === 'string') : undefined,
      description: typeof field.description === 'string' ? field.description : undefined
    })
  }
  return fields
}

/** 将节点类型记录转换为动态 schema 所需结构。 */
function toSchemaNodeType(row: { id: number | string, name: string, fields: unknown }): SchemaNodeType {
  return {
    id: String(row.id),
    name: row.name,
    fields: readNodeTypeFields(row.fields)
  }
}

/** 读取当前作品动态 schema 所需的节点类型与层级定义。 */
async function querySchemaData(novelId: string): Promise<ContextSchemaData> {
  const [nodeTypes, levels] = await Promise.all([
    listNodeTypes(novelId),
    listLevels(novelId)
  ])
  return {
    nodeTypes: nodeTypes.map(toSchemaNodeType),
    levels: levels.map(level => ({
      id: level.id,
      name: level.name,
      level: level.level
    }))
  }
}

const schemaDataCache = new WeakMap<ActionContext, Promise<ContextSchemaData>>()

/** 按动作上下文加载节点类型与层级定义。 */
function loadSchemaData(context: ActionContext): Promise<ContextSchemaData> {
  const cached = schemaDataCache.get(context)
  if (cached) return cached
  const loading = querySchemaData(context.novelId)
  schemaDataCache.set(context, loading)
  return loading
}

/** 读取当前作品内指定节点类型及其字段定义。 */
async function requireNodeTypeSchema(novelId: string, nodeTypeId: string): Promise<SchemaNodeType> {
  const nodeTypes = await listNodeTypes(novelId)
  const row = nodeTypes.find(nodeType => nodeType.id === nodeTypeId)
  if (!row) {
    throw new Error('未找到节点类型')
  }
  return toSchemaNodeType(row)
}

/** 格式化字段默认值。 */
function formatFieldDefault(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

/** 生成字段说明，供工具 schema 自描述。 */
function nodeFieldDescription(field: NodeTypeField): string {
  const parts = [field.label || field.key]
  if (field.description?.trim()) {
    parts.push(field.description.trim())
  }
  parts.push(`字段类型：${field.type}`)
  if (field.required) {
    parts.push('必填')
  }
  if (field.type === 'enum' && field.options?.length) {
    parts.push(`可选值：${field.options.join('、')}`)
  }
  if (field.type === 'date') {
    parts.push('日期时间字符串，例如 2026-12-16T08:00:00Z')
  }
  if (field.type === 'json') {
    parts.push('任意合法 JSON 值')
  }
  if (field.default !== undefined) {
    parts.push(`默认值：${formatFieldDefault(field.default)}`)
  }
  return parts.join('；')
}

/** 按字段定义构造字段校验 schema。 */
function buildNodeFieldSchema(field: NodeTypeField): z.ZodType {
  let schema: z.ZodType
  switch (field.type) {
    case 'string':
    case 'text':
      schema = field.required ? z.string().min(1, '请填写必填字段') : z.string()
      break
    case 'number':
      schema = z.number().finite('需要有限数字')
      break
    case 'boolean':
      schema = z.boolean()
      break
    case 'date':
      schema = z.string().refine(value => !Number.isNaN(Date.parse(value)), '需要合法的日期时间')
      break
    case 'enum': {
      const options = field.options ?? []
      schema = options.length
        ? z.enum(options as [string, ...string[]])
        : z.string().refine(() => false, '该枚举字段未配置可选选项')
      break
    }
    case 'json':
      schema = z.json()
      break
    default:
      schema = z.unknown()
  }
  const described = schema.describe(nodeFieldDescription(field))
  return field.required ? described : described.optional()
}

/** 按节点类型的 fields 组装 data 校验 schema。 */
function buildNodeDataSchema(fields: NodeTypeField[], nodeTypeInfo?: SchemaNodeType): z.ZodType<Record<string, unknown>> {
  const shape = Object.fromEntries(fields.map(field => [field.key, buildNodeFieldSchema(field)]))
  const description = nodeTypeInfo
    ? `节点类型「${nodeTypeInfo.name}」(ID: ${nodeTypeInfo.id}) 的字段数据`
    : '节点字段数据'
  return z.strictObject(shape).describe(description) as z.ZodType<Record<string, unknown>>
}

/** 按当前作品的节点类型组装 data 的可选结构。 */
function buildNodeDataUnionSchema(nodeTypes: SchemaNodeType[]): z.ZodType<Record<string, unknown>> {
  if (!nodeTypes.length) {
    return z.strictObject({}).describe('当前作品尚未定义节点类型，没有可用字段') as z.ZodType<Record<string, unknown>>
  }
  const schemas = nodeTypes.map(nodeType => buildNodeDataSchema(nodeType.fields, nodeType))
  if (schemas.length === 1) {
    return schemas[0]!
  }
  return z.union(schemas) as z.ZodType<Record<string, unknown>>
}

/** 按节点类型字段定义校验并整理节点字段数据。 */
function parseNodeData(nodeTypeInfo: SchemaNodeType, data: unknown): Record<string, unknown> {
  const parsed = buildNodeDataSchema(nodeTypeInfo.fields, nodeTypeInfo).safeParse(data)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map(issue => `${issue.path.join('.') || 'data'}: ${issue.message}`)
      .join('; ')
    throw new Error(`节点字段数据无效：${details}`)
  }
  return parsed.data
}

/** 解析新建节点动作的输入 schema。 */
async function createNodeInputSchema(context: ActionContext): Promise<z.ZodType<CreateNodeActionInput>> {
  const { nodeTypes, levels } = await loadSchemaData(context)
  const nodeTypeId = nodeTypes.length
    ? z.enum(nodeTypes.map(nodeType => nodeType.id) as [string, ...string[]]).describe('节点类型 ID；必须是当前作品已有的节点类型，可通过 list_novel_node_types 查询')
    : z.string().min(1).describe('节点类型 ID；当前作品尚未定义节点类型')
  const levelIds = levels.map(level => level.id)
  const levelId = levelIds.length
    ? z.enum(levelIds as [string, ...string[]]).describe('层级 ID；必须是当前作品已有的层级，可通过 list_novel_levels 查询')
    : z.string().min(1).describe('层级 ID；当前作品尚未定义层级，可通过 list_novel_levels 查询')
  return z.strictObject({
    nodeTypeId,
    levelId,
    name: z.string().trim().min(1).max(200, '节点名称过长').describe('节点名称，不能为空，最多 200 字符'),
    description: z.string().nullish().describe('节点说明，可省略'),
    data: buildNodeDataUnionSchema(nodeTypes).describe('节点字段数据：按所选节点类型的 fields 定义填写；没有字段时传空对象')
  }) as unknown as z.ZodType<CreateNodeActionInput>
}

/** 解析更新节点动作的输入 schema。 */
async function updateNodeInputSchema(context: ActionContext): Promise<z.ZodType<UpdateNodeActionInput>> {
  const { nodeTypes, levels } = await loadSchemaData(context)
  const nodeTypeId = nodeTypes.length
    ? z.enum(nodeTypes.map(nodeType => nodeType.id) as [string, ...string[]]).optional().describe('新的节点类型 ID；可通过 list_novel_node_types 查询，省略则保持原类型')
    : z.string().min(1).optional().describe('新的节点类型 ID；当前作品尚未定义节点类型')
  const levelIds = levels.map(level => level.id)
  const levelId = levelIds.length
    ? z.enum(levelIds as [string, ...string[]]).optional().describe('新的层级 ID；必须是当前作品已有的层级，可通过 list_novel_levels 查询')
    : z.string().min(1).optional().describe('新的层级 ID；当前作品尚未定义层级，可通过 list_novel_levels 查询')
  return z.strictObject({
    nodeId: z.string().min(1).describe('节点 ID；可通过语义检索、章节关联资料或 get_novel_node 获取'),
    nodeTypeId,
    levelId,
    name: z.string().trim().min(1).max(200, '节点名称过长').optional().describe('新的节点名称，不能为空，最多 200 字符'),
    description: z.string().nullish().describe('新的节点说明；传空字符串或 null 可清除说明'),
    data: buildNodeDataUnionSchema(nodeTypes).optional().describe('节点字段数据：按目标节点类型的 fields 定义填写；提供时完整替换原数据，省略则保持原数据')
  }).refine(
    input => input.nodeTypeId !== undefined
      || input.levelId !== undefined
      || input.name !== undefined
      || input.description !== undefined
      || input.data !== undefined,
    '至少提供一项要更新的内容'
  ) as unknown as z.ZodType<UpdateNodeActionInput>
}

const nodeTypeActionFieldSchema = z.strictObject({
  key: z.string()
    .trim()
    .regex(/^[a-z][a-z0-9_]*$/, '字段 key 只能包含小写字母、数字和下划线，且以字母开头')
    .describe('字段 key：节点 data 对象中的属性名，只能包含小写字母、数字和下划线并以字母开头，同一节点类型内不能重复'),
  label: z.string().trim().min(1, '字段显示名不能为空').max(100, '字段显示名过长').describe('字段显示名，用于界面展示'),
  type: z.enum(NODE_FIELD_TYPES, '字段类型不合法').describe('字段数据类型：string=单行文本，text=长文本，number=数字，boolean=布尔，date=日期时间字符串，enum=枚举字符串，json=任意合法 JSON 值'),
  required: z.boolean().default(false).describe('是否必填，默认 false'),
  default: z.json().optional().describe('可选默认值，必须是合法 JSON 值；应与字段类型匹配'),
  options: z.array(z.string().trim().min(1, '枚举选项不能为空')).max(100, '枚举选项过多').optional().describe('可选值列表；type 为 enum 时必填且至少一项，其他类型不使用'),
  description: z.string().trim().max(500, '字段说明过长').optional().describe('可选字段说明')
}).superRefine((field, ctx) => {
  if (field.type === 'enum' && (!field.options || !field.options.length)) {
    ctx.addIssue({ code: 'custom', message: '枚举字段需要至少一个选项', path: ['options'] })
  }
})

const nodeTypeActionFieldsSchema = z.array(nodeTypeActionFieldSchema)
  .max(50, '字段数量最多 50 个')
  .superRefine((fields, ctx) => {
    const keys = new Set<string>()
    fields.forEach((field, index) => {
      if (keys.has(field.key)) {
        ctx.addIssue({ code: 'custom', message: `字段 key 重复：${field.key}`, path: [index, 'key'] })
      }
      keys.add(field.key)
    })
  })

const createNodeTypeActionSchema = z.strictObject({
  type: z.string()
    .trim()
    .min(1, '节点类型 type 不能为空')
    .max(100, '节点类型标识过长')
    .regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字')
    .describe('节点类型标识：只能包含小写字母和数字，在当前作品内唯一，用作类型页面路径'),
  name: z.string().trim().min(1, '节点类型名称不能为空').max(100, '节点类型名称过长').describe('节点类型名称'),
  description: z.string().trim().max(1000, '节点类型说明过长').nullish().describe('可选：节点类型说明；传空字符串或 null 表示无说明'),
  icon: z.enum(NODE_TYPE_ICONS, '图标不合法').optional().describe('可选：节点类型图标名，必须来自支持列表；省略时使用 i-lucide-shapes'),
  color: z.enum(SEMANTIC_COLORS, '颜色不合法').optional().describe('可选：节点类型语义颜色；省略时使用 primary'),
  fields: nodeTypeActionFieldsSchema.optional().describe('可选：字段定义列表，省略时为空；字段定义决定该类型节点 data 的结构与校验规则')
})

const updateNodeTypeActionSchema = z.strictObject({
  nodeTypeId: z.string().trim().min(1, '节点类型 ID 不能为空').describe('要编辑的节点类型 ID；可通过 list_novel_node_types 查询'),
  type: z.string()
    .trim()
    .min(1, '节点类型 type 不能为空')
    .max(100, '节点类型标识过长')
    .regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字')
    .optional()
    .describe('新的节点类型标识；省略则保持原值'),
  name: z.string().trim().min(1, '节点类型名称不能为空').max(100, '节点类型名称过长').optional().describe('新的节点类型名称；省略则保持原值'),
  description: z.string().trim().max(1000, '节点类型说明过长').nullish().describe('新的节点类型说明；传空字符串或 null 可清除说明；省略则保持原值'),
  icon: z.enum(NODE_TYPE_ICONS, '图标不合法').optional().describe('新的节点类型图标名；省略则保持原值'),
  color: z.enum(SEMANTIC_COLORS, '颜色不合法').optional().describe('新的节点类型语义颜色；省略则保持原值'),
  fields: nodeTypeActionFieldsSchema.optional().describe('新的完整字段定义列表；提供时整体替换原字段定义，省略则保持原字段；已有节点的 data 不会自动迁移，后续写入按新字段校验')
}).refine(
  input => input.type !== undefined
    || input.name !== undefined
    || input.description !== undefined
    || input.icon !== undefined
    || input.color !== undefined
    || input.fields !== undefined,
  '至少提供一项要更新的内容'
)

const deleteNodeTypeActionSchema = z.strictObject({
  nodeTypeId: z.string().trim().min(1, '节点类型 ID 不能为空').describe('要删除的节点类型 ID；可通过 list_novel_node_types 查询；类型下仍有节点时无法删除')
})

type NodeTypeActionField = z.output<typeof nodeTypeActionFieldSchema>
type CreateNodeTypeActionInput = z.output<typeof createNodeTypeActionSchema>
type UpdateNodeTypeActionInput = z.output<typeof updateNodeTypeActionSchema>
type DeleteNodeTypeActionInput = z.output<typeof deleteNodeTypeActionSchema>

/** 将动作输入的字段定义整理为仓储使用的字段结构。 */
function normalizeNodeTypeFields(fields?: NodeTypeActionField[]): NodeTypeField[] {
  return (fields ?? []).map(field => ({
    key: field.key,
    label: field.label,
    type: field.type,
    required: field.required,
    ...(field.default !== undefined ? { default: field.default } : {}),
    ...(field.type === 'enum' && field.options?.length ? { options: field.options } : {}),
    ...(field.description ? { description: field.description } : {})
  }))
}

/** 读取当前作品内指定的节点类型，拒绝访问其他作品的类型。 */
async function requireOwnedNodeType(novelId: string, nodeTypeId: string) {
  const nodeTypes = await listNodeTypes(novelId)
  const target = nodeTypes.find(nodeType => nodeType.id === nodeTypeId)
  if (!target) {
    throw new Error('未找到节点类型')
  }
  return target
}

/** 整理节点类型动作的返回结构。 */
function toNodeTypeActionResult(row: NodeTypeDto) {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    description: row.description,
    icon: row.icon,
    color: row.color,
    fields: row.fields
  }
}

/** 注册节点 Actions。 */
export function registerNodeActions() {
  actionService.register({
    name: 'list_novel_node_types',
    title: '节点类型列表',
    description: '读取当前作品的全部节点类型，返回每个类型的 ID、type 标识、名称、说明、图标、颜色与字段定义列表；字段定义包含 key、名称、字段类型、是否必填、默认值、可选项与说明，可用于确认节点应填写的字段或作为编辑、删除节点类型的依据。',
    inputSchema: z.strictObject({}),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品的全部节点类型及其字段定义。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      const nodeTypes = await listNodeTypes(context.novelId)
      return {
        items: nodeTypes.map(row => ({
          id: row.id,
          type: row.type,
          name: row.name,
          description: row.description,
          icon: row.icon,
          color: row.color,
          fields: row.fields
        }))
      }
    }
  })

  actionService.register({
    name: 'list_novel_levels',
    title: '层级列表',
    description: '读取当前作品的设定层级列表，返回每个层级的 ID、名称、层级数值与说明；可用于新建或调整节点时选择层级。',
    inputSchema: z.strictObject({}),
    allowedIdentities: READ_IDENTITIES,
    toolset: 'novel_read',
    /** 读取当前作品的设定层级列表。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      const levels = await listLevels(context.novelId)
      return {
        items: levels.map(row => ({
          id: row.id,
          name: row.name,
          level: row.level,
          description: row.description
        }))
      }
    }
  })

  actionService.register<CreateNodeActionInput>({
    name: 'create_novel_node',
    title: '新建节点',
    description: '在当前作品中新建一个世界观节点，返回新节点的 ID、节点类型 ID、层级 ID、名称、说明与字段数据；节点类型和层级必须来自当前作品，data 需符合所选节点类型的 fields 定义。',
    inputSchema: createNodeInputSchema,
    allowedIdentities: WRITE_IDENTITIES,
    toolset: 'node_write',
    /** 在当前作品中新建一个世界观节点。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      await requireRunningTask(context)
      const nodeTypeInfo = await requireNodeTypeSchema(context.novelId, input.nodeTypeId)
      const data = parseNodeData(nodeTypeInfo, input.data)
      const created = await createNode({
        novelId: context.novelId,
        nodeTypeId: input.nodeTypeId,
        levelId: input.levelId,
        name: input.name,
        description: input.description?.trim() || null,
        data
      })
      scheduleSourceEmbeddingRefresh('node', created.id)
      return {
        id: created.id,
        nodeTypeId: created.nodeTypeId,
        levelId: created.levelId,
        name: created.name,
        description: created.description,
        data: created.data
      }
    }
  })

  actionService.register<UpdateNodeActionInput>({
    name: 'update_novel_node',
    title: '更新节点',
    description: '更新当前作品中指定世界观节点的名称、说明、所属类型、所属层级或字段数据，返回更新后的节点 ID、节点类型 ID、层级 ID、名称、说明与字段数据；data 需符合目标节点类型的 fields 定义，提供时完整替换原字段数据，切换节点类型时需同时提供 data。',
    inputSchema: updateNodeInputSchema,
    allowedIdentities: WRITE_IDENTITIES,
    toolset: 'node_write',
    /** 更新当前作品中指定世界观节点。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      await requireRunningTask(context)
      const [existing] = await db.select({
        id: node.id,
        nodeTypeId: node.nodeTypeId
      }).from(node)
        .innerJoin(novel, eq(novel.id, node.novelId))
        .where(and(
          eq(novel.externalId, context.novelId),
          sql`${node.id}::text = ${input.nodeId}`
        ))
        .limit(1)
      if (!existing) {
        throw new Error('未找到节点')
      }
      const existingNodeTypeId = String(existing.nodeTypeId)
      const targetNodeTypeId = input.nodeTypeId ?? existingNodeTypeId
      if (input.nodeTypeId !== undefined && input.nodeTypeId !== existingNodeTypeId && input.data === undefined) {
        throw new Error('切换节点类型时必须提供 data')
      }
      const targetNodeType = await requireNodeTypeSchema(context.novelId, targetNodeTypeId)
      const patch: {
        nodeTypeId?: string
        levelId?: string
        name?: string
        description?: string | null
        data?: Record<string, unknown>
      } = {}
      if (input.nodeTypeId !== undefined) patch.nodeTypeId = input.nodeTypeId
      if (input.levelId !== undefined) patch.levelId = input.levelId
      if (input.name !== undefined) patch.name = input.name
      if (input.description !== undefined) patch.description = input.description?.trim() || null
      if (input.data !== undefined) patch.data = parseNodeData(targetNodeType, input.data)
      const updated = await updateNode(input.nodeId, patch)
      if (!updated) {
        throw new Error('未找到节点')
      }
      scheduleSourceEmbeddingRefresh('node', updated.id)
      return {
        id: updated.id,
        nodeTypeId: updated.nodeTypeId,
        levelId: updated.levelId,
        name: updated.name,
        description: updated.description,
        data: updated.data
      }
    }
  })

  actionService.register<CreateNodeTypeActionInput>({
    name: 'create_novel_node_type',
    title: '新建节点类型',
    description: '在当前作品中创建一个新的节点类型并定义其字段，返回新类型的 ID、type 标识、名称、说明、图标、颜色与字段定义。type 在当前作品内必须唯一且只能包含小写字母和数字；字段定义会决定该类型节点 data 的结构与校验规则。',
    inputSchema: createNodeTypeActionSchema as unknown as z.ZodType<CreateNodeTypeActionInput>,
    allowedIdentities: WRITE_IDENTITIES,
    toolset: 'node_type_write',
    /** 在当前作品中创建一个新的节点类型。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      await requireRunningTask(context)
      const created = await createNodeType({
        novelId: context.novelId,
        type: input.type,
        name: input.name,
        description: input.description?.trim() || null,
        icon: input.icon ?? 'i-lucide-shapes',
        color: input.color ?? 'primary',
        fields: normalizeNodeTypeFields(input.fields)
      })
      return toNodeTypeActionResult(created)
    }
  })

  actionService.register<UpdateNodeTypeActionInput>({
    name: 'update_novel_node_type',
    title: '编辑节点类型',
    description: '编辑当前作品中指定节点类型的 type 标识、名称、说明、图标、颜色或字段定义，返回更新后的节点类型。只修改提供的字段；提供 fields 时会整体替换原字段定义，已有节点的 data 不会自动迁移，后续节点写入按新字段校验。',
    inputSchema: updateNodeTypeActionSchema as unknown as z.ZodType<UpdateNodeTypeActionInput>,
    allowedIdentities: WRITE_IDENTITIES,
    toolset: 'node_type_write',
    /** 编辑当前作品中指定节点类型。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      await requireRunningTask(context)
      await requireOwnedNodeType(context.novelId, input.nodeTypeId)
      const updated = await updateNodeType(input.nodeTypeId, {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.fields !== undefined ? { fields: normalizeNodeTypeFields(input.fields) } : {})
      })
      if (!updated) {
        throw new Error('未找到节点类型')
      }
      const refreshed = await requireOwnedNodeType(context.novelId, input.nodeTypeId)
      return toNodeTypeActionResult(refreshed)
    }
  })

  actionService.register<DeleteNodeTypeActionInput>({
    name: 'delete_novel_node_type',
    title: '删除节点类型',
    description: '删除当前作品中指定的节点类型，返回被删除类型的 ID、type 标识与名称。类型下仍有节点引用时不能删除；删除前可用 list_novel_node_types 确认类型 ID 与名称。',
    inputSchema: deleteNodeTypeActionSchema as unknown as z.ZodType<DeleteNodeTypeActionInput>,
    allowedIdentities: WRITE_IDENTITIES,
    toolset: 'node_type_write',
    /** 删除当前作品中指定的节点类型。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      await requireRunningTask(context)
      const existing = await requireOwnedNodeType(context.novelId, input.nodeTypeId)
      const deleted = await deleteNodeType(existing.id)
      if (!deleted) {
        throw new Error('节点类型仍被节点引用或已不存在，无法删除')
      }
      return {
        id: existing.id,
        type: existing.type,
        name: existing.name,
        deleted: true
      }
    }
  })
}
