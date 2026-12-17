/** 提交分卷的顺序。 */
import { readIdParam, volumeOrderSchema } from '../../../utils/validation'
import { moveVolumeOrder } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const volumeId = await readIdParam(event, '卷')
  const body = await readValidatedBody(event, data => volumeOrderSchema.parse(data))
  if (!(await moveVolumeOrder(volumeId, body.targetVolumeId, body.position))) {
    throw createError({ statusCode: 400, statusMessage: '卷排序失败' })
  }
  return { ok: true }
})
