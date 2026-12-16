import { z } from 'zod'
import {
  getSchedulingGraph,
  getSchedulingMemberDetail,
  pushSchedulingNotice,
  softInterruptSchedulingMember
} from '../mock/scheduling'
import { findActiveTaskForRole, findProjectTask, pushProjectTask } from '../mock/tasks'
import { actionService } from './actionService'

const REPORT_ROLES = [
  'author',
  'continuity_reviewer',
  'state_extractor',
  'style_editor',
  'worldbuilding_manager'
] as const

export function registerSchedulingActions() {
  actionService.register({
    name: 'list_scheduling_members',
    title: '调度成员角色',
    description: '读取当前作品的调度成员角色与职责，供 Leader 选择协作成员。',
    inputSchema: z.strictObject({}),
    allowedRoles: ['lead_editor'],
    async execute(_input, context) {
      const graph = await getSchedulingGraph(context.novelId)
      return {
        members: graph.members.map(member => ({
          roleName: member.role,
          responsibility: member.description
        }))
      }
    }
  })

  actionService.register({
    name: 'dispatch_member',
    title: '派发任务',
    description: '由 Leader 将任务派发给指定成员，加入任务列表并返回任务 ID，供后续跟踪。仅 Leader 可调用。',
    inputSchema: z.strictObject({
      memberId: z.string().min(1).describe('目标成员 ID，可从 list_scheduling_members 的 roleName 获取'),
      task: z.string().trim().min(1).max(200).describe('派发给该成员的任务描述')
    }),
    allowedRoles: ['lead_editor'],
    async execute(input, context) {
      if (input.memberId === context.memberId) {
        throw new Error('任务需派发给其他调度成员')
      }
      const member = await getSchedulingMemberDetail(context.novelId, input.memberId)
      if (!member) {
        throw new Error('未找到目标成员')
      }
      const task = await pushProjectTask({
        projectId: context.novelId,
        title: input.task,
        role: member.role,
        model: member.model
      })
      return {
        id: task.id
      }
    }
  })

  actionService.register({
    name: 'report_to_leader',
    title: '向 Leader 汇报',
    description: '将任务进展或结果汇报给 Leader，汇报内容会注入 Leader 的上下文。',
    inputSchema: z.strictObject({
      taskId: z.string().min(1).describe('任务 ID，来自 dispatch_member'),
      report: z.string().trim().min(1).max(2000).describe('汇报内容')
    }),
    allowedRoles: REPORT_ROLES,
    async execute(input, context) {
      const task = await findProjectTask(context.novelId, input.taskId)
      if (!task || task.role !== context.role) {
        throw new Error('未找到任务')
      }
      const graph = await getSchedulingGraph(context.novelId)
      const [leader, member] = await Promise.all([
        getSchedulingMemberDetail(context.novelId, graph.leaderId),
        getSchedulingMemberDetail(context.novelId, context.memberId)
      ])
      if (!leader || !member) {
        throw new Error('未找到汇报对象')
      }
      await pushSchedulingNotice(context.novelId, leader.id, {
        kind: 'leader-report',
        taskId: task.id,
        taskTitle: task.title,
        note: input.report,
        fromName: member.name
      })
      return {}
    }
  })

  actionService.register({
    name: 'interrupt_member',
    title: '软中断成员任务',
    description: '由 Leader 对正在处理的成员任务发出软中断，向该成员注入收尾通知并返回任务 ID；仅 Leader 可调用。',
    inputSchema: z.strictObject({
      memberId: z.string().min(1).describe('目标成员 ID，先通过 list_scheduling_members 获取')
    }),
    allowedRoles: ['lead_editor'],
    async execute(input, context) {
      const target = await getSchedulingMemberDetail(context.novelId, input.memberId)
      if (!target) {
        throw new Error('未找到目标成员')
      }
      const task = await findActiveTaskForRole(context.novelId, target.role)
      if (!task) {
        throw new Error('未找到正在处理的任务')
      }
      await softInterruptSchedulingMember(
        context.novelId,
        target.id,
        task.id,
        task.title,
        '请完成当前步骤后执行收尾流程，整理当前进度与交接事项。'
      )
      return {
        id: task.id
      }
    }
  })

  return actionService
}
