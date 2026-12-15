import type { CanonLevel, ChapterStatus, CoverKey, EdgeClass, NodeVariant, SemanticColor, TaskStatus } from '~/types/studio'

export const LEVEL_META: Record<CanonLevel, { label: string, scope: string, timeScale: string }> = {
  L0: { label: 'L0 · 作品根', scope: '主题、世界不变量与规则', timeScale: '全书 · 几乎不变' },
  L1: { label: 'L1 · 卷 / 弧', scope: '主要剧情线、人物弧', timeScale: '卷级 · 长期' },
  L2: { label: 'L2 · 章', scope: '章级剧情线、中程冲突', timeScale: '章级 · 中期' },
  L3: { label: 'L3 · 场景 / 节拍', scope: '短时小剧情、局部目标', timeScale: '场景级 · 短期' },
  L4: { label: 'L4 · 断言 / 事件', scope: '事实、事件、状态变化', timeScale: '瞬时或持久' }
}

export const CHAPTER_STATUS_META: Record<ChapterStatus, { label: string, color: SemanticColor }> = {
  canon: { label: '正典', color: 'success' },
  draft: { label: '草稿', color: 'info' },
  review: { label: '待审', color: 'warning' },
  planned: { label: '待写', color: 'neutral' }
}

export const VARIANT_COLOR: Record<NodeVariant, SemanticColor> = {
  作品: 'primary',
  卷: 'primary',
  章: 'info',
  场景: 'neutral',
  剧情线: 'secondary',
  事件: 'warning',
  人物: 'info',
  地点: 'success',
  区域: 'success',
  路线: 'success',
  组织: 'warning',
  物品: 'neutral',
  规则: 'primary',
  概念: 'primary'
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

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length
}

export function formatWordCount(words: number): string {
  if (words >= 10000) {
    return `${(words / 10000).toFixed(1)} 万字`
  }
  return `${words} 字`
}
