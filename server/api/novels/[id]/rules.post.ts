/** 提交小说的校验规则。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  if (!(await novelExists(novelId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => validationRuleCreateSchema.parse(data))

  const rule = await createValidationRule(novelId, {
    name: body.name,
    description: body.description,
    instruction: body.instruction,
    severity: body.severity,
    enabled: body.enabled
  })
  return rule
})
