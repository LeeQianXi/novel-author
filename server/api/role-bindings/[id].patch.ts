import { EMBEDDING_ROLE } from '../../../app/types/enums'
import { clearProjectEmbeddings, getStudioState, updateRoleBinding } from '../../mock/state'
import { readIdParam, roleBindingUpdateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const bindingId = await readIdParam(event, '角色绑定')
  const body = await readValidatedBody(event, data => roleBindingUpdateSchema.parse(data ?? {}))

  const state = getStudioState()
  const binding = state.roleBindings.find(item => item.id === bindingId)
  if (!binding) {
    throw createError({ statusCode: 404, statusMessage: '角色绑定不存在' })
  }
  if (binding.role === EMBEDDING_ROLE && body.primary !== undefined) {
    const model = state.models.find(item => item.id === body.primary)
    if (!model || !model.caps.includes('Embedding')) {
      throw createError({ statusCode: 400, statusMessage: '向量化角色只能选择 Embedding 模型' })
    }
  }
  const previousPrimary = binding.primary
  if (!updateRoleBinding(bindingId, body)) {
    throw createError({ statusCode: 404, statusMessage: '角色绑定不存在' })
  }
  if (
    binding.role === EMBEDDING_ROLE
    && body.primary !== undefined
    && body.primary !== previousPrimary
  ) {
    clearProjectEmbeddings(binding.projectId)
  }

  return { ok: true }
})
