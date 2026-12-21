/** 取消检查队列中的审批。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const approvalId = readRouteParam(event, 'approvalId', '审批')
  await cancelApproval(novelId, approvalId)
  abortModelPoolRun('approval', approvalId, 'cancel')
  return { ok: true } satisfies OkDto
})
