/** 更新设定层级。 */
import { levelUpdateSchema, readIdParam } from '../../utils/validation'
import { getLevel, updateLevel } from '../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const levelId = await readIdParam(event, '层级')
  const existing = await getLevel(levelId)
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }

  const body = await readValidatedBody(event, data => levelUpdateSchema.parse(data ?? {}))
  const patch: { name?: string, description?: string | null, level?: number } = {}

  if (body.name !== undefined) {
    patch.name = body.name
  }

  if (body.level !== undefined) {
    patch.level = body.level
  }

  if (body.description !== undefined) {
    patch.description = body.description?.trim() || null
  }

  const level = await updateLevel(levelId, patch)
  if (!level) {
    throw createError({ statusCode: 404, statusMessage: '层级不存在' })
  }
  return level
})
