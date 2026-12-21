/** 重试检查受阻的审批。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const approvalId = readRouteParam(event, 'approvalId', '审批')
  await retryApproval(novelId, approvalId)
  wakeModelPool()
  return { ok: true } satisfies OkDto
})
