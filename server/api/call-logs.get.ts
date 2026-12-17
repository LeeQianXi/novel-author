/** 读取调用记录。 */
import { listCallLogs } from '../utils/repository/callLogRepository.ts'

export default defineEventHandler(() => listCallLogs())
