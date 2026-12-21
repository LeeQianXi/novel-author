/** 更新小说的审批。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const id = readRouteParam(event, 'approvalId', '审批')
  const { decision } = await readValidatedBody(event, data => approvalDecisionSchema.parse(data))
  const existing = await getApproval(novelId, id)
  if (!existing) {
    throw createError({ statusCode: 409, message: '审批不存在或已处理' })
  }
  if (!(await decideApproval(id, decision))) {
    throw createError({ statusCode: 409, message: '审批不存在或已处理' })
  }
  if (decision === 'rejected') {
    wakeModelPool()
  }
  return { id, status: decision }
})
