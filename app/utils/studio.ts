import type { ChapterStatus, CoverKey, EdgeClass, SemanticColor, TaskStatus } from '~/types/studio'

export const CHAPTER_STATUS_META: Record<ChapterStatus, { label: string, color: SemanticColor }> = {
  canon: { label: '正典', color: 'success' },
  draft: { label: '草稿', color: 'info' },
  review: { label: '待审', color: 'warning' },
  planned: { label: '待写', color: 'neutral' }
}

export const EDGE_CLASS_META: Record<EdgeClass, { label: string, color: SemanticColor }> = {
  struct: { label: '结构边', color: 'neutral' },
  mesh: { label: '网状边', color: 'info' },
  skip: { label: '跳跃边', color: 'warning' }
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

export const PROJECT_STATUS_COLOR: Record<'筹备中' | '连载中' | '已完结', SemanticColor> = {
  筹备中: 'info',
  连载中: 'success',
  已完结: 'neutral'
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

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length
}

export function formatWordCount(words: number): string {
  if (words >= 10000) {
    return `${(words / 10000).toFixed(1)} 万字`
  }
  return `${words} 字`
}
