import { addNode } from '../../mock/state'

export default defineEventHandler(async (event) => {
  const body = await readBody<Parameters<typeof addNode>[0]>(event)

  if (!body?.projectId || !body?.nodeTypeId || !body?.levelId || !body?.name?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'projectId、nodeTypeId、levelId、name 不能为空' })
  }

  return addNode(body)
})
