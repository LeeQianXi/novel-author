/** 定义小说工作台的数据类型或展示映射。 */
import type {
  AgentIdentity,
  ApprovalKind,
  ApprovalRisk,
  ApprovalStatus,
  ChapterAssertionState,
  ChapterContextLevel,
  ChapterIssueSeverity,
  ChapterStatus,
  CoverKey,
  NodeFieldType,
  NodeTypeIcon,
  ProjectGenre,
  ProjectStatus,
  ProviderProtocol,
  ProviderStatus,
  SemanticColor,
  TaskStatus,
  VolumeStatus,
  WorkspaceSettings
} from '~/types/studio'
import { NODE_FIELD_TYPES, NODE_TYPE_ICONS, PROJECT_GENRES, SEMANTIC_COLORS } from '../types/enums'

/** 工作台全局设置默认值。 */
export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  defaultGenre: PROJECT_GENRES[0],
  defaultTargetWords: 200000,
  taskRefreshSeconds: 5,
  embeddingProviderModel: null,
  updatedAt: ''
}

/** 章节 状态 元数据。 */
export const CHAPTER_STATUS_META: Record<ChapterStatus, { label: string, color: SemanticColor }> = {
  canon: { label: '正典', color: 'success' },
  draft: { label: '草稿', color: 'info' },
  review: { label: '待审', color: 'warning' },
  planned: { label: '待写', color: 'neutral' }
}

/** 任务 状态 元数据。 */
export const TASK_STATUS_META: Record<TaskStatus, { label: string, color: SemanticColor }> = {
  queued: { label: '排队', color: 'neutral' },
  running: { label: '运行中', color: 'info' },
  blocked: { label: '待人工', color: 'warning' },
  paused: { label: '已暂停', color: 'warning' },
  cancelled: { label: '已中断', color: 'neutral' },
  done: { label: '已完成', color: 'success' },
  failed: { label: '失败', color: 'error' }
}

/** c OVERCLASS。 */
export const COVER_CLASS: Record<CoverKey, string> = {
  amber: 'project-cover--amber',
  jade: 'project-cover--jade',
  indigo: 'project-cover--indigo',
  rose: 'project-cover--rose'
}

/** COVER 显示名称。 */
export const COVER_LABEL: Record<CoverKey, string> = {
  amber: '琥珀',
  jade: '青玉',
  indigo: '靛蓝',
  rose: '玫红'
}

/** 项目 状态 元数据。 */
export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string, color: SemanticColor }> = {
  draft: { label: '筹备中', color: 'info' },
  serializing: { label: '连载中', color: 'success' },
  completed: { label: '已完结', color: 'neutral' }
}

/** 项目 GENRE 名称映射。 */
export const PROJECT_GENRE_LABELS: Record<ProjectGenre, string> = {
  eastern_mystery: '东方悬疑',
  eastern_fantasy: '东方奇幻',
  mystery: '悬疑推理',
  road_fantasy: '公路奇幻',
  urban: '都市',
  science_fiction: '科幻',
  historical: '历史'
}

/** 分卷 状态 元数据。 */
export const VOLUME_STATUS_META: Record<VolumeStatus, { label: string, color: SemanticColor }> = {
  planned: { label: '规划中', color: 'neutral' },
  writing: { label: '写作中', color: 'info' },
  completed: { label: '已完成', color: 'success' }
}

const CHINESE_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']

/** 格式化分卷 Number。
 * @param index - 索引
 */
export function formatVolumeNumber(index: number) {
  const number = index + 1
  if (number < 10) {
    return `第${CHINESE_DIGITS[number]}卷`
  }
  if (number < 100) {
    const tens = Math.floor(number / 10)
    const ones = number % 10
    return `第${tens === 1 ? '' : CHINESE_DIGITS[tens]}十${ones ? CHINESE_DIGITS[ones] : ''}卷`
  }
  return `第${number}卷`
}

/** 格式化分卷 标题。
 * @param index - 索引
 * @param title - 标题
 */
export function formatVolumeTitle(index: number, title: string) {
  return `${formatVolumeNumber(index)} ${title}`
}

/** 审批 种类 元数据。 */
export const APPROVAL_KIND_META: Record<ApprovalKind, string> = {
  setting_change: '设定变更',
  chapter_submit: '章节提交',
  new_node: '新节点',
  state_extraction: '状态抽取'
}

/** 审批 RISK 元数据。 */
export const APPROVAL_RISK_META: Record<ApprovalRisk, { label: string, color: SemanticColor }> = {
  low: { label: '低', color: 'neutral' },
  medium: { label: '中', color: 'warning' },
  high: { label: '高', color: 'error' }
}

/** 审批 状态 元数据。 */
export const APPROVAL_STATUS_META: Record<ApprovalStatus, { label: string, color: SemanticColor }> = {
  queued: { label: '待检查', color: 'neutral' },
  running: { label: '检查中', color: 'info' },
  blocked: { label: '检查待人工', color: 'warning' },
  changes_requested: { label: '退回修改', color: 'warning' },
  pending: { label: '待审批', color: 'warning' },
  approved: { label: '已批准', color: 'success' },
  rejected: { label: '已驳回', color: 'error' }
}

/** Agent 身份名称映射。 */
export const IDENTITY_LABELS: Record<AgentIdentity, string> = {
  planner: '规划者',
  worker: '执行者',
  checker: '检查者'
}

/** 章节 上下文 层级 元数据。 */
export const CHAPTER_CONTEXT_LEVEL_META: Record<ChapterContextLevel, { label: string, color: SemanticColor }> = {
  L0: { label: 'L0', color: 'primary' },
  L1: { label: 'L1', color: 'info' },
  L2: { label: 'L2', color: 'info' },
  L3: { label: 'L3', color: 'neutral' },
  L4: { label: 'L4', color: 'warning' },
  summary: { label: '摘要', color: 'neutral' }
}

/** 章节 ASSERTION STATE 名称映射。 */
export const CHAPTER_ASSERTION_STATE_LABELS: Record<ChapterAssertionState, string> = {
  asserted: '强制断言',
  optional: '可选细节',
  proposed: '提议 · 待确认'
}

/** 章节 ISSUE SEVERITY 名称映射。 */
export const CHAPTER_ISSUE_SEVERITY_LABELS: Record<ChapterIssueSeverity, string> = {
  warning: '警告',
  suggestion: '建议',
  pass: '通过'
}

/** 供应方 状态 元数据。 */
export const PROVIDER_STATUS_META: Record<ProviderStatus, { label: string, color: SemanticColor }> = {
  connected: { label: '已连接', color: 'success' },
  configured: { label: '已配置', color: 'info' },
  unconfigured: { label: '未配置', color: 'neutral' }
}

/** 供应方 协议 元数据。 */
export const PROVIDER_PROTOCOL_META: Record<ProviderProtocol, { label: string, icon: string }> = {
  openai: { label: 'OpenAI 兼容', icon: 'i-lucide-cloud' },
  anthropic: { label: 'Anthropic', icon: 'i-lucide-sparkles' },
  ollama: { label: 'Ollama（本地）', icon: 'i-lucide-server' },
  openrouter: { label: 'OpenRouter', icon: 'i-lucide-network' }
}

const NODE_TYPE_COLOR_LABELS: Record<SemanticColor, string> = {
  primary: '主色',
  secondary: '次色',
  info: '信息',
  success: '成功',
  warning: '警告',
  error: '错误',
  neutral: '中性'
}

/** 节点 类型 颜色 选项。 */
export const NODE_TYPE_COLOR_OPTIONS: { label: string, value: SemanticColor }[] = SEMANTIC_COLORS.map(value => ({
  label: NODE_TYPE_COLOR_LABELS[value],
  value
}))

const NODE_TYPE_ICON_LABELS: Record<NodeTypeIcon, string> = {
  'i-lucide-user-round': '人物',
  'i-lucide-globe-2': '世界观',
  'i-lucide-layers': '场景',
  'i-lucide-zap': '事件',
  'i-lucide-book-open': '背景故事',
  'i-lucide-map': '地图',
  'i-lucide-target': '任务',
  'i-lucide-sparkles': '技能',
  'i-lucide-map-pin': '地点',
  'i-lucide-route': '路线',
  'i-lucide-building-2': '组织',
  'i-lucide-package': '物品',
  'i-lucide-shapes': '其他'
}

/** 节点 类型 图标 选项。 */
export const NODE_TYPE_ICON_OPTIONS: { label: string, value: NodeTypeIcon }[] = NODE_TYPE_ICONS.map(value => ({
  label: NODE_TYPE_ICON_LABELS[value],
  value
}))

const NODE_FIELD_TYPE_LABELS: Record<NodeFieldType, string> = {
  string: '单行文本',
  text: '长文本',
  number: '数字',
  boolean: '布尔',
  date: '日期时间',
  enum: '枚举',
  json: 'JSON'
}

/** 节点 字段 类型 选项。 */
export const NODE_FIELD_TYPE_OPTIONS: { label: string, value: NodeFieldType }[] = NODE_FIELD_TYPES.map(value => ({
  label: NODE_FIELD_TYPE_LABELS[value],
  value
}))

/** 统计字数。
 * @param text - 文本
 */
export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length
}

/** 格式化字数。
 * @param words - 字数
 */
export function formatWordCount(words: number): string {
  if (words >= 10000) {
    return `${(words / 10000).toFixed(1)} 万字`
  }
  return `${words} 字`
}

/** 格式化节点 字段 值。
 * @param value - 值
 */
export function formatNodeFieldValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—'
  }
  if (typeof value === 'boolean') {
    return value ? '是' : '否'
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return String(value)
}
