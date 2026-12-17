/** 注册角色池调度、派发及汇报动作。 */
import { z } from 'zod'
import { pushSchedulingNotice, softInterruptSchedulingMember } from '../repository/schedulingRepository.ts'
import { getGoal } from '../repository/goalRepository.ts'
import { findProjectTask, pushProjectTask } from '../repository/taskRepository.ts'
import { actionService } from '../actionService.ts'
import { getRoleBindingByProjectRole } from '../repository/roleBindingRepository.ts'
import { modelGlobalId } from '../modelCatalog.ts'
import { SCHEDULING_MEMBER_ROLES } from '~/types/scheduling.ts'

const WORKER_ROLES = [
  'author', 'continuity_reviewer', 'state_extractor', 'style_editor', 'worldbuilding_manager'
] as const

const REPORT_ROLES = [
  'author',
  'continuity_reviewer',
  'state_extractor',
  'style_editor',
  'worldbuilding_manager'
] as const

/** 注册调度 Actions。 */
export function registerSchedulingActions() {
  actionService.register({
    name: 'list_agent_roles',
    title: '查看角色池',
    description: '列出可接收任务的角色池。',
    inputSchema: z.strictObject({}),
    allowedRoles: ['lead_editor'],
    /** 校验动作权限与参数并执行动作。 */
    execute() {
      return { roles: SCHEDULING_MEMBER_ROLES.filter(role => role !== 'lead_editor') }
    }
  })

  actionService.register({
    name: 'enqueue_task',
    title: '派发任务',
    description: '将当前工单拆分出的任务放入指定角色池的队列，返回任务 ID。',
    inputSchema: z.strictObject({
      role: z.enum(WORKER_ROLES),
      task: z.string().trim().min(1).max(200).describe('任务标题'),
      brief: z.string().trim().min(1).max(10000).describe('任务范围、所需输入与验收条件')
    }),
    allowedRoles: ['lead_editor'],
    /** 将当前工单拆分出的任务放入指定角色池的队列，返回任务 ID。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const binding = await getRoleBindingByProjectRole(context.novelId, input.role)
      if (!binding) throw new Error('角色模型未配置')
      const goal = context.goalId === null ? null : await getGoal(context.novelId, context.goalId)
      if (!goal) {
        throw new Error('未找到当前目标')
      }
      const task = await pushProjectTask({
        projectId: context.novelId,
        goalId: goal.id,
        title: input.task,
        role: input.role,
        model: modelGlobalId(binding.primaryProviderId, binding.primaryModelId),
        brief: input.brief
      })
      return {
        id: task.id
      }
    }
  })

  actionService.register({
    name: 'report_to_leader',
    title: '向 Leader 汇报',
    description: '将当前任务的进展或需处理的问题汇报给 Leader。',
    inputSchema: z.strictObject({
      report: z.string().trim().min(1).max(2000).describe('汇报内容')
    }),
    allowedRoles: REPORT_ROLES,
    /** 将当前任务的进展或需处理的问题汇报给 Leader。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const task = context.taskId ? await findProjectTask(context.novelId, context.taskId) : null
      if (!task || task.role !== context.role) {
        throw new Error('未找到任务')
      }
      await pushSchedulingNotice(context.novelId, 'lead_editor', {
        kind: 'leader-report',
        taskId: task.id,
        taskTitle: task.title,
        note: input.report,
        fromName: context.role
      })
      return {}
    }
  })

  actionService.register({
    name: 'interrupt_member',
    title: '软中断成员任务',
    description: '向当前工单中指定任务的执行者发送收尾通知。',
    inputSchema: z.strictObject({
      taskId: z.string().min(1).describe('当前工单中的任务 ID')
    }),
    allowedRoles: ['lead_editor'],
    /** 向当前工单中指定任务的执行者发送收尾通知。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const task = await findProjectTask(context.novelId, input.taskId)
      if (!task || task.goalId !== context.goalId || task.status !== 'running' || task.role === 'lead_editor') {
        throw new Error('未找到正在处理的任务')
      }
      await softInterruptSchedulingMember(
        context.novelId,
        task.role,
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
