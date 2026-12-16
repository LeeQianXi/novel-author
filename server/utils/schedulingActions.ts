import { z } from 'zod'
import {
  applySchedulingIntervention,
  dispatchSchedulingMember,
  getSchedulingGraph,
  getSchedulingMemberDetail
} from '../mock/scheduling'
import { actionService } from './actionService'

function memberSummary(member: {
  id: string
  name: string
  role: string
  status: string
  currentTask: string | null
  progress: number | null
}) {
  return {
    id: member.id,
    name: member.name,
    role: member.role,
    status: member.status,
    currentTask: member.currentTask,
    progress: member.progress
  }
}

export function registerSchedulingActions() {
  actionService.register({
    name: 'list_scheduling_members',
    description: '读取当前项目的调度成员、状态、当前任务和进度。',
    inputSchema: z.object({}),
    async execute(_input, context) {
      const graph = await getSchedulingGraph(context.projectId)
      return {
        leaderId: graph.leaderId,
        members: graph.members.map(memberSummary)
      }
    }
  })

  actionService.register({
    name: 'dispatch_member',
    description: '由 Leader 把任务派发给指定成员。仅 Leader 可调用。',
    inputSchema: z.object({
      memberId: z.string().min(1).describe('目标成员 ID，先通过 list_scheduling_members 获取'),
      task: z.string().trim().min(1).max(200).describe('派发给该成员的任务描述')
    }),
    roles: ['lead_editor'],
    async execute(input, context) {
      if (input.memberId === context.memberId) {
        throw new Error('不能把任务派发给 Leader 自身')
      }
      const detail = await dispatchSchedulingMember(
        context.projectId,
        input.memberId,
        input.task
      )
      if (!detail) {
        throw new Error('目标成员不存在')
      }
      return memberSummary(detail)
    }
  })

  actionService.register({
    name: 'interrupt_member',
    description: '由 Leader 中断指定成员当前正在执行的任务。仅 Leader 可调用。',
    inputSchema: z.object({
      memberId: z.string().min(1).describe('目标成员 ID，先通过 list_scheduling_members 获取')
    }),
    roles: ['lead_editor'],
    async execute(input, context) {
      const target = await getSchedulingMemberDetail(context.projectId, input.memberId)
      if (!target) {
        throw new Error('目标成员不存在')
      }
      if (!target.currentTask) {
        throw new Error('目标成员当前没有可中断的任务')
      }
      const detail = await applySchedulingIntervention(
        context.projectId,
        input.memberId,
        'interrupt',
        'Leader 中断任务'
      )
      if (!detail) {
        throw new Error('目标成员不存在')
      }
      return memberSummary(detail)
    }
  })

  return actionService
}
