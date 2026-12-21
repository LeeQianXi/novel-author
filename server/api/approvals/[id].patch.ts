/** 更新审批。 */
export default defineEventHandler(async (event) => {
  const id = await readIdParam(event, '审批')
  const { decision } = await readValidatedBody(event, data => approvalDecisionSchema.parse(data))
  if (!(await decideApproval(id, decision))) {
    throw createError({ statusCode: 409, statusMessage: '审批不存在或已处理' })
  }
  return { id, status: decision }
})
