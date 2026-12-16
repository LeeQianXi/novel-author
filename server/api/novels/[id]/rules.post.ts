import { addValidationRule, getStudioState } from '../../../mock/state'
import { readIdParam, validationRuleCreateSchema } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!getStudioState().projects.some(project => project.id === projectId)) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => validationRuleCreateSchema.parse(data))

  const rule = addValidationRule({
    projectId,
    name: body.name,
    description: body.description,
    instruction: body.instruction,
    severity: body.severity,
    enabled: body.enabled
  })
  if (!rule) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  return rule
})
