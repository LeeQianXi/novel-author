import { z } from 'zod'
import { SCHEDULING_MEMBER_ROLES } from '~/types/scheduling.ts'
import { actionService } from '../actionService.ts'
import { getGoal } from '../repository/goalRepository.ts'

export function registerGoalActions() {
  actionService.register({
    name: 'read_current_goal',
    title: '当前目标',
    description: '读取 Leader 当前选择的作品目标，用于对齐写作方向。',
    inputSchema: z.strictObject({}),
    allowedRoles: SCHEDULING_MEMBER_ROLES,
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
