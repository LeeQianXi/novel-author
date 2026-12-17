/** 提交小说的校验规则。 */
import { readIdParam, validationRuleCreateSchema } from '../../../utils/validation'
import { createValidationRule, projectExists } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => validationRuleCreateSchema.parse(data))

  const rule = await createValidationRule(projectId, {
    name: body.name,
    description: body.description,
    instruction: body.instruction,
    severity: body.severity,
    enabled: body.enabled
  })
  return rule
})
