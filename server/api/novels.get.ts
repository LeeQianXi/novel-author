/** 读取小说。 */
import { listProjects } from '../utils/repository/worksRepository.ts'

export default defineEventHandler(() => listProjects())
