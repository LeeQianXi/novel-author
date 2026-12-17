/** 更新小说。 */
import { getProject, updateProject } from '../../../utils/repository/worksRepository.ts'
import { projectUpdateSchema, readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')

  const currentProject = await getProject(projectId)
  if (!currentProject) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => projectUpdateSchema.parse(data ?? {}))
  const project = await updateProject(projectId, body)
  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return project
})
