/** 提交小说的工单。 */
import { createGoal } from '../../../utils/repository/goalRepository.ts'
import { goalCreateSchema, readIdParam } from '../../../utils/validation'
import { projectExists } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '未找到小说' })
  }
  const body = await readValidatedBody(event, data => goalCreateSchema.parse(data))
  return createGoal(projectId, {
    title: body.title,
    description: body.description,
    chapterId: body.chapterId ?? null
  })
})
