/** 更新角色模型配置。 */
import { EMBEDDING_ROLE } from '../../../app/types/enums'
import { clearProjectEmbeddings } from '../../utils/repository/embeddingRepository.ts'
import { getModel } from '../../utils/modelCatalog'
import { getRoleBindingRefs, updateRoleBinding } from '../../utils/repository/roleBindingRepository.ts'
import { readIdParam, roleBindingUpdateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const bindingId = await readIdParam(event, '角色绑定')
  const body = await readValidatedBody(event, data => roleBindingUpdateSchema.parse(data ?? {}))

  const binding = await getRoleBindingRefs(bindingId)
  if (!binding) {
    throw createError({ statusCode: 404, statusMessage: '角色绑定不存在' })
  }
  if (body.primary !== undefined) {
    const model = await getModel(body.primary)
    if (!model) {
      throw createError({ statusCode: 400, statusMessage: '角色绑定的模型不存在' })
    }
    if (binding.role === EMBEDDING_ROLE && !model.caps.includes('Embedding')) {
      throw createError({ statusCode: 400, statusMessage: '向量化角色只能选择 Embedding 模型' })
    }
    if (binding.role !== EMBEDDING_ROLE && model.caps.includes('Embedding')) {
      throw createError({ statusCode: 400, statusMessage: '非向量化角色只能选择对话模型' })
    }
  }
  if (body.backup !== undefined && body.backup) {
    const backup = await getModel(body.backup)
    if (!backup) {
      throw createError({ statusCode: 400, statusMessage: '角色绑定的备用模型不存在' })
    }
    if (binding.role === EMBEDDING_ROLE && !backup.caps.includes('Embedding')) {
      throw createError({ statusCode: 400, statusMessage: '向量化角色的备用模型只能是 Embedding 模型' })
    }
    if (binding.role !== EMBEDDING_ROLE && backup.caps.includes('Embedding')) {
      throw createError({ statusCode: 400, statusMessage: '非向量化角色的备用模型只能是对话模型' })
    }
  }
  const previousPrimary = `${binding.primaryProviderId}:${binding.primaryModelId}`
  const updated = await updateRoleBinding(bindingId, body)
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: '角色绑定不存在' })
  }
  if (
    binding.role === EMBEDDING_ROLE
    && body.primary !== undefined
    && body.primary !== previousPrimary
  ) {
    await clearProjectEmbeddings(binding.projectId)
  }

  return { ok: true }
})
