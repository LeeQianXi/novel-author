/** 提交分卷的顺序。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const volumeId = readRouteParam(event, 'volumeId', '卷')
  const body = await readValidatedBody(event, data => volumeOrderSchema.parse(data))

  const novel = await getNovel(novelId)
  if (!novel) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  if (!novel.volumes.some(volume => volume.id === volumeId)) {
    throw createError({ statusCode: 404, message: '卷不存在' })
  }
  if (!novel.volumes.some(volume => volume.id === body.targetVolumeId)) {
    throw createError({ statusCode: 400, message: '卷排序失败' })
  }
  if (!(await moveVolumeOrder(volumeId, body.targetVolumeId, body.position))) {
    throw createError({ statusCode: 400, message: '卷排序失败' })
  }
  return { ok: true }
})
