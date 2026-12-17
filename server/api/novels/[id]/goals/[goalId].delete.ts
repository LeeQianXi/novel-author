/** 删除小说的工单。 */
import { deleteGoal } from '../../../../utils/repository/goalRepository.ts'
import { readIdParam, readRouteParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const value = Number(readRouteParam(event, 'goalId', '目标'))
  if (!Number.isInteger(value) || value <= 0) {
    throw createError({ statusCode: 400, statusMessage: '目标 id 无效' })
  }
  if (!(await deleteGoal(projectId, value))) {
    throw createError({ statusCode: 404, statusMessage: '未找到目标' })
  }
  return { ok: true }
})
