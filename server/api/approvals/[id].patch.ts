import { decideApproval } from '../../mock/state'
import { approvalDecisionSchema, readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const approvalId = await readIdParam(event, '审批')
  const body = await readValidatedBody(event, data => approvalDecisionSchema.parse(data))

  if (!decideApproval(approvalId, body.decision)) {
    throw createError({ statusCode: 404, statusMessage: '审批不存在或已处理' })
  }

  return { ok: true }
})
