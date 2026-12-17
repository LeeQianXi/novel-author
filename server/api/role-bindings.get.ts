/** 读取角色模型配置。 */
import { listRoleBindings } from '../utils/repository/roleBindingRepository.ts'

export default defineEventHandler(() => listRoleBindings())
