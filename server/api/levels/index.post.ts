import { levelCreateSchema } from '../../utils/validation'
import { createLevel } from '../../utils/worksRepository'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => levelCreateSchema.parse(data))

  return createLevel({
    projectId: body.projectId,
    name: body.name,
    level: body.level,
    description: body.description ?? null
  })
})
