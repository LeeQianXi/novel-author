import { addNodeType, getStudioState } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const body = await readBody<Parameters<typeof addNodeType>[0]>(event)

  if (!body?.projectId || !body?.type || !body?.name?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'projectId、type、name 不能为空' })
  }

  if (getStudioState().nodeTypes.some(type => type.projectId === body.projectId && type.type === body.type)) {
    throw createError({ statusCode: 409, statusMessage: '同一部小说下 type 已存在' })
  }

  return addNodeType(body)
})
