import { createProject } from '../utils/worksRepository'
import { novelCreateSchema } from '../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => novelCreateSchema.parse(data))
  return createProject(body)
})
