import { listProjectTasks } from '../../../mock/tasks'
import { projectExists } from '../../../utils/worksRepository'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return listProjectTasks(projectId)
})
