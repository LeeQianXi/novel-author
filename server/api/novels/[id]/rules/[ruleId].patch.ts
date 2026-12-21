/** 更新校验规则。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const ruleId = readRouteParam(event, 'ruleId', '规则')
  const rules = await listValidationRules(novelId)
  if (!rules.some(rule => rule.id === ruleId)) {
    throw createError({ statusCode: 404, message: '规则不存在' })
  }
  const body = await readValidatedBody(event, data => validationRuleUpdateSchema.parse(data ?? {}))

  const rule = await updateValidationRule(ruleId, body)
  if (!rule) {
    throw createError({ statusCode: 404, message: '规则不存在' })
  }
  return rule
})
