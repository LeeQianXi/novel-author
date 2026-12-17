import { listRoleBindings } from '../utils/repository/roleBindingRepository.ts'

export default defineEventHandler(() => listRoleBindings())
