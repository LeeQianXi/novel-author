import { decideApproval } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const approvalId = getRouterParam(event, 'id')

  if (!approvalId) {
    throw createError({ statusCode: 400, statusMessage: '缺少审批 id' })
  }

  const body = await readBody<{ decision: 'approved' | 'rejected' }>(event)

  if (body?.decision !== 'approved' && body?.decision !== 'rejected') {
    throw createError({ statusCode: 400, statusMessage: 'decision 只能是 approved 或 rejected' })
  }

  if (!decideApproval(approvalId, body.decision)) {
    throw createError({ statusCode: 404, statusMessage: '审批不存在或已处理' })
  }

  return { ok: true }
})
