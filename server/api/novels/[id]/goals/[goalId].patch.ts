/** 更新小说的工单。 */
import { updateGoal } from '../../../../utils/repository/goalRepository.ts'
import { goalUpdateSchema, readIdParam, readRouteParam } from '../../../../utils/validation'

/** 读取工单 ID。
 * @param event - 事件
 */
function readGoalId(event: Parameters<typeof readRouteParam>[0]) {
  const value = Number(readRouteParam(event, 'goalId', '目标'))
  if (!Number.isInteger(value) || value <= 0) {
    throw createError({ statusCode: 400, statusMessage: '目标 id 无效' })
  }
  return value
}

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const goalId = readGoalId(event)
  const body = await readValidatedBody(event, data => goalUpdateSchema.parse(data ?? {}))
  const patch: {
    /** 标题。 */
    title?: string
    /** 描述。 */
    description?: string
    /** 章节ID。 */
    chapterId?: number | null
  } = {}
  if (body.title !== undefined) {
    patch.title = body.title
  }
  if (body.description !== undefined) {
    patch.description = body.description
  }
  if (body.chapterId !== undefined) {
    patch.chapterId = body.chapterId
  }
  const goal = await updateGoal(projectId, goalId, patch)
  if (!goal) {
    throw createError({ statusCode: 404, statusMessage: '未找到目标' })
  }
  return goal
})
