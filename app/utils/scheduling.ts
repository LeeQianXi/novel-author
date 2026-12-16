import type { SemanticColor } from '~/types/studio'
import type {
  SchedulingInterventionAction,
  SchedulingMemberStatus
} from '~/types/scheduling'

export const SCHEDULING_MEMBER_STATUS_META: Record<
  SchedulingMemberStatus,
  { label: string, color: SemanticColor }
> = {
  idle: { label: '空闲', color: 'neutral' },
  running: { label: '执行中', color: 'info' },
  waiting: { label: '等待人工', color: 'warning' },
  paused: { label: '已暂停', color: 'neutral' },
  error: { label: '异常', color: 'error' }
}

export const SCHEDULING_INTERVENTION_LABELS: Record<
  SchedulingInterventionAction,
  string
> = {
  interrupt: '中断任务',
  pause: '暂停调度',
  resume: '恢复调度',
  retry: '重新调度',
  message: '人工指令'
}
