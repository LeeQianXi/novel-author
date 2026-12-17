/** 读取章节。 */
import { getChapterDetail } from '../../utils/repository/worksRepository.ts'
import { readIdParam } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')

  const chapter = await getChapterDetail(chapterId)
  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return chapter
})
