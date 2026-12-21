/** 注册 Planner 使用的任务派发与任务查看动作。 */
import { z } from 'zod'
import { completeGoal, getGoal } from '../repository/goalRepository.ts'
import { listProjectTasks, pushProjectTask } from '../repository/taskRepository.ts'
import { actionService } from '../actionService.ts'

/** 注册模型池 Actions。 */
export function registerPoolActions() {
  actionService.register({
    name: 'enqueue_task',
    title: '放入任务池',
    description: '将当前目标拆出的任务放入任务池，等待全局模型池领取。',
    inputSchema: z.strictObject({
      task: z.string().trim().min(1).max(200).describe('任务标题'),
      brief: z.string().trim().min(1).max(10000).describe('任务范围、所需输入与验收条件')
    }),
    allowedIdentities: ['planner'],
    /** 将当前工单拆分出的任务放入任务池，返回任务 ID。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const goal = context.goalId === null ? null : await getGoal(context.novelId, context.goalId)
      if (!goal) {
        throw new Error('未找到当前目标')
      }
      const task = await pushProjectTask({
        projectId: context.novelId,
        goalId: goal.id,
        title: input.task,
        model: null,
        brief: input.brief
      })
      return { id: task.id }
    }
  })

  actionService.register({
    name: 'list_project_tasks',
    title: '查看任务池',
    description: '读取当前目标下已放入任务池的任务状态、进度和交接摘要。',
    inputSchema: z.strictObject({}),
    allowedIdentities: ['planner'],
    /** 读取当前目标下已放入任务池的任务状态、进度和交接摘要。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      if (context.goalId === null) throw new Error('当前没有目标')
      const tasks = (await listProjectTasks(context.novelId)).filter(task => task.goalId === context.goalId)
      return {
        tasks: tasks.map(({ id, title, status, progress, summary }) => ({
          id, title, status, progress, summary
        }))
      }
    }
  })

  actionService.register({
    name: 'complete_goal',
    title: '完成目标',
    description: '结束当前目标的规划处理并保存规划摘要。',
    inputSchema: z.strictObject({
      summary: z.string().trim().min(1).max(10000).describe('规划摘要与待处理事项')
    }),
    allowedIdentities: ['planner'],
    endsTask: true,
    /** 结束当前目标的规划处理并保存规划摘要。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      if (context.goalId === null || !(await completeGoal(context.novelId, context.goalId, input.summary))) {
        throw new Error('当前目标不可完成')
      }
      return { id: context.goalId, status: 'done' }
    }
  })
}
