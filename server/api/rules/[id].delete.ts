import { removeValidationRule } from '../../mock/state'
import { readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const ruleId = await readIdParam(event, '规则')
  if (!removeValidationRule(ruleId)) {
    throw createError({ statusCode: 404, statusMessage: '规则不存在' })
  }
  return { ok: true }
})
