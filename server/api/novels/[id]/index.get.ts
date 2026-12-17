/** 读取小说。 */
import { getProject } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const project = await getProject(projectId)

  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  return project
})
