import type { CallLog } from '../../app/types/studio'

const callLogs: CallLog[] = [
  { id: 'log-1', projectId: 'wugang', time: '今天 01:02', task: '第三章 正文起草', role: 'author', model: 'gpt-4.1', tokens: '12.4k / 3.1k', latency: '48.2s', success: true },
  { id: 'log-2', projectId: 'wugang', time: '今天 00:58', task: '第二章 连续性审校', role: 'continuity_reviewer', model: 'claude-sonnet-4', tokens: '8.7k / 1.6k', latency: '21.4s', success: true },
  { id: 'log-3', projectId: 'wugang', time: '昨天 23:40', task: '第四章 锚点规划', role: 'lead_editor', model: 'claude-sonnet-4', tokens: '6.2k / 2.3k', latency: '31.8s', success: true },
  { id: 'log-4', projectId: 'wugang', time: '昨天 22:15', task: '第二章 状态抽取', role: 'state_extractor', model: 'gpt-4.1-mini', tokens: '4.8k / 0.9k', latency: '9.6s', success: false },
  { id: 'log-5', projectId: 'shanhai', time: '昨天 18:22', task: '世界观同步', role: 'worldbuilding_manager', model: 'claude-sonnet-4', tokens: '3.1k / 1.2k', latency: '14.2s', success: true },
  { id: 'log-6', projectId: 'qiri', time: '3 天前 09:10', task: '卷末复盘', role: 'continuity_reviewer', model: 'claude-sonnet-4', tokens: '15.6k / 2.8k', latency: '52.7s', success: true }
]

export default defineEventHandler(() => callLogs)
