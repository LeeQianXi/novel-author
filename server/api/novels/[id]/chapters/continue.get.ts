/** 读取小说的章节的续写章节。 */
import { getContinueChapter } from '../../../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')
  return getContinueChapter(projectId)
})
