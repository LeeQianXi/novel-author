/** 更新小说的调度。 */
import { getSchedulingMemberDetail } from '../../../../utils/repository/schedulingRepository.ts'
import {
  getRoleBindingByProjectRole,
  updateRoleBinding
} from '../../../../utils/repository/roleBindingRepository.ts'
import { listModels } from '../../../../utils/modelCatalog'
import { projectExists } from '../../../../utils/repository/worksRepository.ts'
import {
  readIdParam,
  readRouteParam,
  schedulingModelSchema
} from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  const memberId = readRouteParam(event, 'memberId', '成员')
  const body = await readValidatedBody(event, data => schedulingModelSchema.parse(data ?? {}))
  if (!(await projectExists(projectId))) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }
  const model = (await listModels()).find(item => item.id === body.model)
  if (!model) {
    throw createError({ statusCode: 400, statusMessage: '模型不存在' })
  }
  if (model.caps.includes('Embedding')) {
    throw createError({ statusCode: 400, statusMessage: '调度成员只能选择非 Embedding 模型' })
  }
  const detail = await getSchedulingMemberDetail(projectId, memberId)
  if (!detail) {
    throw createError({ statusCode: 404, statusMessage: '调度成员不存在' })
  }
  const binding = await getRoleBindingByProjectRole(projectId, detail.role)
  if (!binding) {
    throw createError({ statusCode: 409, statusMessage: '该成员没有对应的角色绑定' })
  }
  const updatedBinding = await updateRoleBinding(binding.id, { primary: model.id })
  if (!updatedBinding) {
    throw createError({ statusCode: 409, statusMessage: '角色绑定已不存在' })
  }
  const member = await getSchedulingMemberDetail(projectId, memberId)
  if (!member) {
    throw createError({ statusCode: 404, statusMessage: '调度成员不存在' })
  }
  return member
})
