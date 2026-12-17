/** 读取小说的调度共享信息。 */
import { getSchedulingSharedData } from '../../../utils/schedulingShared'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const shared = await getSchedulingSharedData(projectId)
  if (!shared) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return shared
})
