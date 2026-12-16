import { approvalDecisionSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const approvalId = await readIdParam(event, '审批')
  const body = await readValidatedBody(event, data => approvalDecisionSchema.parse(data))

  void approvalId
  void body
  throw createError({ statusCode: 404, statusMessage: '审批流程尚未接入' })
})
