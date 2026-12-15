import { updateRoleBinding } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const bindingId = getRouterParam(event, 'id')

  if (!bindingId) {
    throw createError({ statusCode: 400, statusMessage: '缺少角色绑定 id' })
  }

  const body = await readBody<Parameters<typeof updateRoleBinding>[1]>(event)

  if (!updateRoleBinding(bindingId, body ?? {})) {
    throw createError({ statusCode: 404, statusMessage: '角色绑定不存在' })
  }

  return { ok: true }
})
