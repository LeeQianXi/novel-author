import type {
  ApprovalKind,
  ApprovalRisk,
  ChapterStatus,
  CoverKey,
  NodeFieldType,
  ProjectStatus,
  ProviderStatus,
  SemanticColor,
  TaskStatus,
  VolumeStatus
} from '~/types/studio'

export const CHAPTER_STATUS_META: Record<ChapterStatus, { label: string, color: SemanticColor }> = {
  canon: { label: '正典', color: 'success' },
  draft: { label: '草稿', color: 'info' },
  review: { label: '待审', color: 'warning' },
  planned: { label: '待写', color: 'neutral' }
}

export const TASK_STATUS_META: Record<TaskStatus, { label: string, color: SemanticColor }> = {
  queued: { label: '排队', color: 'neutral' },
  running: { label: '运行中', color: 'info' },
  blocked: { label: '待人工', color: 'warning' },
  done: { label: '已完成', color: 'success' },
  failed: { label: '失败', color: 'error' }
}

export const COVER_CLASS: Record<CoverKey, string> = {
  amber: 'project-cover--amber',
  jade: 'project-cover--jade',
  indigo: 'project-cover--indigo',
  rose: 'project-cover--rose'
}

export const COVER_LABEL: Record<CoverKey, string> = {
  amber: '琥珀',
  jade: '青玉',
  indigo: '靛蓝',
  rose: '玫红'
}

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string, color: SemanticColor }> = {
  draft: { label: '筹备中', color: 'info' },
  serializing: { label: '连载中', color: 'success' },
  completed: { label: '已完结', color: 'neutral' }
}

export const VOLUME_STATUS_META: Record<VolumeStatus, { label: string, color: SemanticColor }> = {
  planned: { label: '规划中', color: 'neutral' },
  writing: { label: '写作中', color: 'info' },
  completed: { label: '已完成', color: 'success' }
}

const CHINESE_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']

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

export function formatVolumeTitle(index: number, title: string) {
  return `${formatVolumeNumber(index)} ${title}`
}

export const APPROVAL_KIND_META: Record<ApprovalKind, string> = {
  setting_change: '设定变更',
  chapter_submit: '章节提交',
  new_node: '新节点',
  state_extraction: '状态抽取'
}

export const APPROVAL_RISK_META: Record<ApprovalRisk, { label: string, color: SemanticColor }> = {
  low: { label: '低', color: 'neutral' },
  medium: { label: '中', color: 'warning' },
  high: { label: '高', color: 'error' }
}

export const PROVIDER_STATUS_META: Record<ProviderStatus, { label: string, color: SemanticColor }> = {
  connected: { label: '已连接', color: 'success' },
  configured: { label: '已配置', color: 'info' },
  unconfigured: { label: '未配置', color: 'neutral' }
}

export const NODE_TYPE_COLOR_OPTIONS: { label: string, value: SemanticColor }[] = [
  { label: '主色', value: 'primary' },
  { label: '次色', value: 'secondary' },
  { label: '信息', value: 'info' },
  { label: '成功', value: 'success' },
  { label: '警告', value: 'warning' },
  { label: '错误', value: 'error' },
  { label: '中性', value: 'neutral' }
]

export const NODE_TYPE_ICON_OPTIONS: { label: string, value: string }[] = [
  { label: '人物', value: 'i-lucide-user-round' },
  { label: '世界观', value: 'i-lucide-globe-2' },
  { label: '场景', value: 'i-lucide-layers' },
  { label: '事件', value: 'i-lucide-zap' },
  { label: '背景故事', value: 'i-lucide-book-open' },
  { label: '地图', value: 'i-lucide-map' },
  { label: '任务', value: 'i-lucide-target' },
  { label: '技能', value: 'i-lucide-sparkles' },
  { label: '地点', value: 'i-lucide-map-pin' },
  { label: '路线', value: 'i-lucide-route' },
  { label: '组织', value: 'i-lucide-building-2' },
  { label: '物品', value: 'i-lucide-package' },
  { label: '其他', value: 'i-lucide-shapes' }
]

export const NODE_FIELD_TYPE_OPTIONS: { label: string, value: NodeFieldType }[] = [
  { label: '单行文本', value: 'string' },
  { label: '长文本', value: 'text' },
  { label: '数字', value: 'number' },
  { label: '布尔', value: 'boolean' },
  { label: '日期时间', value: 'date' },
  { label: '枚举', value: 'enum' },
  { label: 'JSON', value: 'json' }
]

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length
}

export function formatWordCount(words: number): string {
  if (words >= 10000) {
    return `${(words / 10000).toFixed(1)} 万字`
  }
  return `${words} 字`
}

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
