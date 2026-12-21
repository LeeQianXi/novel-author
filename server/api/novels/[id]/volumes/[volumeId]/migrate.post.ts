/** 提交分卷的migrate。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const volumeId = readRouteParam(event, 'volumeId', '卷')
  const body = await readValidatedBody(event, data => volumeMigrateSchema.parse(data))
  if (body.targetVolumeId === volumeId) {
    throw createError({ statusCode: 400, message: '目标卷不能与当前卷相同' })
  }

  const novel = await getNovel(novelId)
  if (!novel) {
    throw createError({ statusCode: 404, message: '小说不存在' })
  }
  if (!novel.volumes.some(volume => volume.id === volumeId)) {
    throw createError({ statusCode: 404, message: '卷不存在' })
  }
  if (!novel.volumes.some(volume => volume.id === body.targetVolumeId)) {
    throw createError({ statusCode: 400, message: '目标卷不存在或不属于同一部小说' })
  }

  const migrated = await migrateVolumeChapters(volumeId, body.targetVolumeId)
  return { migrated }
})
