/** 删除模型供应方。 */
import { removeProvider } from '../../utils/modelCatalog'
import { readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const providerId = await readIdParam(event, 'Provider')
  const result = await removeProvider(providerId)
  if (!result.removed && !result.inUse) {
    throw createError({ statusCode: 404, statusMessage: 'Provider 不存在' })
  }
  if (result.inUse) {
    throw createError({
      statusCode: 409,
      statusMessage: '仍有向量化配置或模型池使用该 Provider 的模型，无法删除'
    })
  }
  return { ok: true }
})
