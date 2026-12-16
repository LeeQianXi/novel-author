import { updateRoleBinding } from '../../mock/state'
import { readIdParam, roleBindingUpdateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const bindingId = await readIdParam(event, '角色绑定')
  const body = await readValidatedBody(event, data => roleBindingUpdateSchema.parse(data ?? {}))

  if (!updateRoleBinding(bindingId, body)) {
    throw createError({ statusCode: 404, statusMessage: '角色绑定不存在' })
  }

  return { ok: true }
})
