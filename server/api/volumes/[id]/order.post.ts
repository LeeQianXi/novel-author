/** 提交分卷的顺序。 */
export default defineEventHandler(async (event) => {
  const volumeId = await readIdParam(event, '卷')
  const body = await readValidatedBody(event, data => volumeOrderSchema.parse(data))
  if (!(await moveVolumeOrder(volumeId, body.targetVolumeId, body.position))) {
    throw createError({ statusCode: 400, statusMessage: '卷排序失败' })
  }
  return { ok: true }
})
