/** 定义服务端请求参数的校验规则。 */
import type { H3Event } from 'h3'
import { z } from 'zod'
import {
  DEFAULT_CHAPTER_OPTION_LIMIT,
  DEFAULT_NOVEL_GENRE,
  DEFAULT_QUEUE_LIMIT,
  MAX_CHAPTER_OPTION_LIMIT,
  MAX_QUEUE_LIMIT,
  NOVEL_GENRE_MAX_LENGTH
} from '#shared/constants'

const requiredText = (message: string) => z.string().trim().min(1, message)

const novelGenreSchema = z.string().trim().max(NOVEL_GENRE_MAX_LENGTH, '作品类型过长')

const semanticColorSchema = z.enum(SEMANTIC_COLORS, '颜色不合法')

const nodeFieldTypeSchema = z.enum(NODE_FIELD_TYPES, '字段类型不合法')

const nodeTypeFieldSchema = z.object({
  key: z.string().min(1, '字段 key 不能为空'),
  label: requiredText('字段名称不能为空'),
  type: nodeFieldTypeSchema,
  required: z.boolean().default(false),
  default: z.unknown().optional(),
  options: z.array(z.string()).optional(),
  description: z.string().optional()
})

/** 读取ID Param。
 * @param event - 事件
 * @param label - 显示名称
 */
export async function readIdParam(event: H3Event, label: string) {
  const schema = z.object({ id: requiredText(`缺少${label} id`) })
  const params = await getValidatedRouterParams(event, data => schema.parse(data))
  return params.id
}

/** 读取route Param。
 * @param event - 事件
 * @param name - 名称
 * @param label - 显示名称
 */
export function readRouteParam(event: H3Event, name: string, label: string) {
  const value = getRouterParam(event, name)
  if (!value) {
    throw createError({ statusCode: 400, message: `缺少${label} id` })
  }
  return value
}

/** 工单 Create 校验结构。 */
export const goalCreateSchema = z.object({
  title: requiredText('请填写目标标题').max(200, '目标标题过长'),
  description: requiredText('请填写目标描述'),
  chapterId: z.number().int('请选择有效章节').positive('请选择有效章节').nullable().optional()
})

/** 工单 Update 校验结构。 */
export const goalUpdateSchema = z.object({
  title: requiredText('请填写目标标题').max(200, '目标标题过长').optional(),
  description: requiredText('请填写目标描述').optional(),
  chapterId: z.number().int('请选择有效章节').positive('请选择有效章节').nullable().optional()
})

/** 任务 Create 校验结构。 */
export const taskCreateSchema = z.object({
  title: requiredText('请填写任务标题').max(200, '任务标题过长'),
  brief: z.string().trim().max(10000, '任务说明过长').default(''),
  chapterId: z.number().int('请选择有效章节').positive('请选择有效章节').nullable().optional()
})

/** 模型池 Create 校验结构。 */
export const modelPoolCreateSchema = z.object({
  role: z.enum(AGENT_IDENTITIES, '角色无效'),
  providerModel: requiredText('请选择模型').max(300, '模型标识过长'),
  scale: z.number().int('副本数必须是整数').min(1, '副本数至少为 1').max(16, '副本数最多为 16').default(1)
})

/** 模型池 Update 校验结构。 */
export const modelPoolUpdateSchema = z.object({
  scale: z.number().int('副本数必须是整数').min(1, '副本数至少为 1').max(16, '副本数最多为 16')
})

/** 模型池 List 查询校验结构。 */
export const modelPoolListQuerySchema = z.object({
  role: z.enum(AGENT_IDENTITIES, '角色无效').optional()
})

/** 模型测试校验结构。 */
export const modelTestSchema = z.object({
  model: requiredText('模型不能为空')
})

/** 工作台全局设置 Update 校验结构。 */
export const workspaceSettingsUpdateSchema = z.strictObject({
  defaultGenre: novelGenreSchema.optional(),
  defaultTargetWords: z.number().int('目标字数必须是整数').positive('目标字数必须大于 0').max(10000000, '目标字数过大').optional(),
  taskRefreshSeconds: z.number().int('刷新间隔必须是整数').min(1, '刷新间隔至少 1 秒').max(60, '刷新间隔最多 60 秒').optional(),
  embeddingProviderModel: z.string().trim().min(1, '请选择向量化模型').max(300, '模型标识过长').nullable().optional()
}).refine(input => Object.keys(input).length > 0, '至少修改一项设置')

/** 审批 Decision 校验结构。 */
export const approvalDecisionSchema = z.object({
  decision: z.enum(APPROVAL_DECISIONS, 'decision 只能是 approved 或 rejected')
})

/** 章节 Create 校验结构。 */
export const chapterCreateSchema = z.object({
  volumeId: z.string().trim().min(1, '目标卷不存在').optional(),
  title: z.string().trim().max(200, '章节标题过长').optional()
})

/** 章节 Update 校验结构。 */
export const chapterUpdateSchema = z.object({
  title: z.string().trim().min(1, '章节标题不能为空').max(200, '章节标题过长').optional(),
  summary: z.string().optional(),
  content: z.string().optional(),
  status: z.enum(CHAPTER_STATUSES, '章节状态无效').optional()
})

/** 章节 Move 校验结构。 */
export const chapterMoveSchema = z.object({
  targetVolumeId: requiredText('缺少目标卷')
})

/** 章节 顺序 校验结构。 */
export const chapterOrderSchema = z.object({
  targetChapterId: requiredText('章节排序参数无效'),
  position: z.enum(ORDER_POSITIONS, '章节排序参数无效')
})

/** 分卷 顺序 校验结构。 */
export const volumeOrderSchema = z.object({
  targetVolumeId: requiredText('卷排序参数无效'),
  position: z.enum(ORDER_POSITIONS, '卷排序参数无效')
})

/** 节点 类型 顺序 校验结构。 */
export const nodeTypeOrderSchema = z.object({
  targetTypeId: requiredText('节点类型排序参数无效'),
  position: z.enum(ORDER_POSITIONS, '节点类型排序参数无效')
})

/** 工具集变更校验结构。 */
export const toolsetUpdateSchema = z.object({
  changes: z.array(z.object({
    name: requiredText('工具名称不能为空'),
    enabled: z.boolean()
  })).min(1, '至少提交一项工具开关变更').max(100, '变更项过多')
}).superRefine((value, ctx) => {
  const names = new Set<string>()
  value.changes.forEach((change, index) => {
    if (names.has(change.name)) {
      ctx.addIssue({ code: 'custom', message: `工具重复：${change.name}`, path: ['changes', index, 'name'] })
    }
    names.add(change.name)
  })
})

/** 语义 检索 校验结构。 */
export const semanticSearchSchema = z.object({
  query: z.string().trim().min(1, '检索内容不能为空').max(2000, '检索内容过长'),
  limit: z.number().int().min(1, '检索数量无效').max(20, '检索数量无效').default(8)
})

/** 队列查询 校验结构。 */
export const queueQuerySchema = z.object({
  limit: z.coerce.number().int('数量无效').min(1, '数量无效').max(MAX_QUEUE_LIMIT, '数量无效').default(DEFAULT_QUEUE_LIMIT)
})

/** 章节选项查询 校验结构。 */
export const chapterOptionQuerySchema = z.object({
  query: z.string().trim().max(100, '搜索内容过长').default(''),
  limit: z.coerce.number().int('数量无效').min(1, '数量无效').max(MAX_CHAPTER_OPTION_LIMIT, '数量无效').default(DEFAULT_CHAPTER_OPTION_LIMIT)
})

/** 章节 页码 查询 校验结构。 */
export const chapterPageQuerySchema = z.object({
  volumeId: requiredText('缺少卷 id'),
  page: z.coerce.number().int('页码无效').min(1, '页码无效').default(1),
  pageSize: z.coerce.number().int('分页大小无效').min(1, '分页大小无效').max(100, '分页大小无效').default(20)
})

/** 章节 关系集合 校验结构。 */
export const chapterRelationsSchema = z.object({
  nodeRelations: z.array(z.object({
    nodeId: requiredText('节点 id 不能为空'),
    relation: z.string().max(100, '关系名称过长').default(''),
    note: z.string().default('')
  })).optional(),
  previousChapterIds: z.array(z.string().min(1, '章节 id 不能为空')).optional(),
  ruleRelations: z.array(z.object({
    ruleId: requiredText('规则 id 不能为空'),
    enabled: z.boolean().optional()
  })).optional()
})

/** 层级 Create 校验结构。 */
export const levelCreateSchema = z.object({
  name: requiredText('层级名称不能为空').max(100, '层级名称过长'),
  level: z.number('层级必须是非负整数').int('层级必须是非负整数').min(0, '层级必须是非负整数'),
  description: z.string().nullish()
})

/** 层级 Update 校验结构。 */
export const levelUpdateSchema = z.object({
  name: requiredText('层级名称不能为空').max(100, '层级名称过长').optional(),
  level: z.number('层级必须是非负整数').int('层级必须是非负整数').min(0, '层级必须是非负整数').optional(),
  description: z.string().nullish()
})

/** 层级 Migrate 校验结构。 */
export const levelMigrateSchema = z.object({
  targetLevelId: requiredText('缺少目标层级')
})

/** 节点 Create 校验结构。 */
export const nodeCreateSchema = z.object({
  nodeTypeId: requiredText('节点类型不能为空'),
  levelId: requiredText('层级不能为空'),
  name: requiredText('节点名称不能为空').max(200, '节点名称过长'),
  description: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
})

/** 节点 Update 校验结构。 */
export const nodeUpdateSchema = z.object({
  nodeTypeId: requiredText('节点类型不能为空').optional(),
  levelId: requiredText('层级不能为空').optional(),
  name: requiredText('节点名称不能为空').max(200, '节点名称过长').optional(),
  description: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
})

/** 节点 类型 Create 校验结构。 */
export const nodeTypeCreateSchema = z.object({
  type: requiredText('节点类型 type 不能为空').max(100, '节点类型标识过长').regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字'),
  name: requiredText('节点类型名称不能为空').max(100, '节点类型名称过长'),
  description: z.string().nullish(),
  icon: z.enum(NODE_TYPE_ICONS, '图标不合法').optional(),
  color: semanticColorSchema,
  fields: z.array(nodeTypeFieldSchema).optional(),
  sortOrder: z.number().int().optional()
})

/** 节点 类型 Update 校验结构。 */
export const nodeTypeUpdateSchema = z.object({
  type: requiredText('节点类型 type 不能为空').max(100, '节点类型标识过长').regex(/^[a-z0-9]+$/, 'type 只能包含小写字母和数字').optional(),
  name: requiredText('节点类型名称不能为空').max(100, '节点类型名称过长').optional(),
  description: z.string().nullish(),
  icon: z.enum(NODE_TYPE_ICONS, '图标不合法').optional(),
  color: semanticColorSchema.optional(),
  fields: z.array(nodeTypeFieldSchema).optional(),
  sortOrder: z.number().int().optional(),
  meta: z.record(z.string(), z.unknown()).optional()
})

/** 小说 Create 校验结构。 */
export const novelCreateSchema = z.object({
  title: requiredText('title 不能为空').max(200, '作品名称过长'),
  genre: novelGenreSchema.default(DEFAULT_NOVEL_GENRE),
  premise: z.string().default(''),
  targetWords: z.coerce.number().int('目标字数必须是整数').min(0, '目标字数不能为负数').max(10000000, '目标字数过大').default(0)
})

/** 小说 Update 校验结构。 */
export const novelUpdateSchema = z.object({
  title: requiredText('作品名称不能为空').max(200, '作品名称过长').optional(),
  genre: novelGenreSchema.optional(),
  premise: z.string().trim().optional(),
  status: z.enum(NOVEL_STATUSES, '作品状态无效').optional(),
  cover: z.enum(NOVEL_COVERS, '封面色无效').optional(),
  targetWords: z.number('目标字数必须大于 0').finite('目标字数必须大于 0').int('目标字数必须是整数').positive('目标字数必须大于 0').max(10000000, '目标字数过大').optional(),
  volumes: z.array(z.object({
    id: requiredText('卷 id 不能为空'),
    title: requiredText('卷名称不能为空').max(200, '卷名称过长'),
    description: z.string().nullish(),
    status: z.enum(VOLUME_STATUSES, '卷状态无效')
  })).min(1, '至少保留一个卷').optional()
})

const validationSeveritySchema = z.enum(VALIDATION_RULE_SEVERITIES, '严重度不合法')

/** 校验 规则 Create 校验结构。 */
export const validationRuleCreateSchema = z.object({
  name: requiredText('规则名称和判定指令不能为空').max(200, '规则名称过长'),
  description: z.string().optional(),
  instruction: requiredText('规则名称和判定指令不能为空'),
  severity: validationSeveritySchema.default('warning'),
  enabled: z.boolean().optional()
})

/** 校验 规则 Update 校验结构。 */
export const validationRuleUpdateSchema = z.object({
  name: requiredText('规则名称不能为空').max(200, '规则名称过长').optional(),
  description: z.string().optional(),
  instruction: requiredText('判定指令不能为空').optional(),
  severity: validationSeveritySchema.optional(),
  enabled: z.boolean().optional()
})

const providerBaseUrl = z.string()
  .trim()
  .min(1, 'Base URL 不能为空')
  .refine(value => /^https?:\/\//.test(value), 'Base URL 必须以 http:// 或 https:// 开头')

/** 供应方 Create 校验结构。 */
export const providerCreateSchema = z.object({
  name: requiredText('Provider 名称不能为空').max(200, 'Provider 名称过长'),
  protocol: z.enum(PROVIDER_PROTOCOLS, 'Provider 协议不合法'),
  baseUrl: providerBaseUrl,
  apiKey: z.string().optional()
})

/** 供应方 Update 校验结构。 */
export const providerUpdateSchema = z.object({
  name: requiredText('Provider 名称不能为空').max(200, 'Provider 名称过长').optional(),
  protocol: z.enum(PROVIDER_PROTOCOLS, 'Provider 协议不合法').optional(),
  baseUrl: providerBaseUrl.optional(),
  apiKey: z.string().optional(),
  clearApiKey: z.boolean().optional()
})

/** 分卷 Migrate 校验结构。 */
export const volumeMigrateSchema = z.object({
  targetVolumeId: requiredText('缺少目标卷')
})
