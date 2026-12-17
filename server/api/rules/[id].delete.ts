/** 删除校验规则。 */
import { readIdParam } from '../../utils/validation'
import { deleteValidationRule } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const ruleId = await readIdParam(event, '规则')
  if (!(await deleteValidationRule(ruleId))) {
    throw createError({ statusCode: 404, statusMessage: '规则不存在' })
  }
  return { ok: true }
})
