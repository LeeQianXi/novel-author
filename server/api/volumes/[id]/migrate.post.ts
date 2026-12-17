/** 提交分卷的migrate。 */
import { readIdParam, volumeMigrateSchema } from '../../../utils/validation'
import { migrateVolumeChapters } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const volumeId = await readIdParam(event, '卷')
  const body = await readValidatedBody(event, data => volumeMigrateSchema.parse(data))
  if (body.targetVolumeId === volumeId) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不能与当前卷相同' })
  }

  const migrated = await migrateVolumeChapters(volumeId, body.targetVolumeId)
  return { migrated }
})
