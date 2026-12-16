import { addNodeType, getStudioState } from '../../mock/state'
import { nodeTypeCreateSchema } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => nodeTypeCreateSchema.parse(data))

  if (getStudioState().nodeTypes.some(type => type.projectId === body.projectId && type.type === body.type)) {
    throw createError({ statusCode: 409, statusMessage: '同一部小说下 type 已存在' })
  }

  return addNodeType(body)
})
