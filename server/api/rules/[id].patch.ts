/** 更新校验规则。 */
import { readIdParam, validationRuleUpdateSchema } from '../../utils/validation'
import { updateValidationRule } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const ruleId = await readIdParam(event, '规则')
  const body = await readValidatedBody(event, data => validationRuleUpdateSchema.parse(data ?? {}))

  const rule = await updateValidationRule(ruleId, body)
  if (!rule) {
    throw createError({ statusCode: 404, statusMessage: '规则不存在' })
  }
  return rule
})
