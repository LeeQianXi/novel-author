/** 读取工作台全局设置。 */
import { getWorkspaceSettings } from '../utils/repository/settingRepository.ts'

export default defineEventHandler(() => getWorkspaceSettings())
