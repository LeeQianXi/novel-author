/** 注册读取当前目标的动作。 */
import { z } from 'zod'

/** 注册目标 Actions。 */
export function registerGoalActions() {
  actionService.register({
    name: 'read_current_goal',
    title: '当前目标',
    description: '读取当前目标的信息，返回目标 ID、标题、描述与关联章节 ID。',
    inputSchema: z.strictObject({}),
    allowedIdentities: AGENT_IDENTITIES,
    toolset: 'goal_planning',
    /** 读取当前目标的信息，返回目标 ID、标题、描述与关联章节 ID。
     * @param _input - 输入
     * @param context - 上下文
     */
    async execute(_input, context) {
      const goal = context.goalId !== null ? await getGoal(context.novelId, context.goalId) : null
      if (!goal) {
        throw new Error('未找到当前目标')
      }
      return {
        id: goal.id,
        title: goal.title,
        description: goal.description,
        chapterId: goal.chapterId
      }
    }
  })

  return actionService
}
