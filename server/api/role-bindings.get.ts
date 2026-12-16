import { listRoleBindings } from '../utils/roleBindingRepository'

export default defineEventHandler(() => listRoleBindings())
