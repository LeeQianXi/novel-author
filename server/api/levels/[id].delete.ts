/** 删除设定层级。 */
import { readIdParam } from '../../utils/validation'
import { deleteLevel } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const levelId = await readIdParam(event, '层级')

  const result = await deleteLevel(levelId)
  if (!result) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }
  return { ok: true, removedNodes: result.removedNodes }
})
