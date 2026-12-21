/** 注册 Planner 使用的任务派发与任务查看动作。 */
import { z } from 'zod'

/** 注册模型池 Actions。 */
export function registerPoolActions() {
  actionService.register({
    name: 'enqueue_task',
    title: '放入任务池',
    description: '为当前目标创建待执行任务，返回新任务 ID。',
    inputSchema: z.strictObject({
      task: z.string().trim().min(1).max(200).describe('任务标题，简洁概括要完成的工作'),
      brief: z.string().trim().min(1).max(10000).describe('任务说明：写作范围、需要参考的资料、完成标准与验收条件')
    }),
    allowedIdentities: ['planner'],
    toolset: 'goal_planning',
    /** 为当前目标创建待执行任务，返回新任务 ID。
     * @param input - 输入
     * @param context - 上下文
     */
    async execute(input, context) {
      const goal = context.goalId === null ? null : await getGoal(context.novelId, context.goalId)
      if (!goal) {
        throw new Error('未找到当前目标')
      }
      if (goal.status !== 'running') {
        throw new Error('当前目标不在运行中，无法派发任务')
      }
      const task = await pushNovelTask({
        novelId: context.novelId,
        goalId: goal.id,
        title: input.task,
        brief: input.brief
      })
      wakeModelPool()
      return { id: task.id }
    }
  })

  actionService.register({
    name: 'list_novel_tasks',
    title: '查看任务池',
    description: '读取当前目标下已创建的任务列表，返回任务 ID、标题、状态与总结。',
    inputSchema: z.strictObject({}),
    allowedIdentities: ['planner'],
    toolset: 'goal_planning',
    /** 读取当前目标下已创建的任务列表，返回任务 ID、标题、状态与总结。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      if (context.goalId === null) throw new Error('当前没有目标')
      const tasks = (await listNovelTasks(context.novelId)).filter(task => task.goalId === context.goalId)
      return {
        tasks: tasks.map(({ id, title, status, summary }) => ({
          id, title, status, summary
        }))
      }
    }
  })

  actionService.register({
    name: 'complete_goal',
    title: '完成目标',
    description: '完成当前目标并保存规划摘要，返回目标 ID 与状态。',
    inputSchema: z.strictObject({
      summary: z.string().trim().min(1).max(10000).describe('规划摘要与待处理事项')
    }),
    allowedIdentities: ['planner'],
    toolset: 'goal_planning',
    required: true,
    endsTask: true,
    /** 完成当前目标并保存规划摘要，返回目标 ID 与状态。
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
