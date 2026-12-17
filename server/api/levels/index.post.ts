/** 提交设定层级。 */
import { levelCreateSchema } from '../../utils/validation'
import { createLevel } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => levelCreateSchema.parse(data))

  return createLevel({
    projectId: body.projectId,
    name: body.name,
    level: body.level,
    description: body.description ?? null
  })
})
