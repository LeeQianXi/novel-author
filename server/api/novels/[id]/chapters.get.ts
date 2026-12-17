/** 读取小说的章节。 */
import { getProjectChapters } from '../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return getProjectChapters(projectId)
})
