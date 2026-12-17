/** 提交章节的移动。 */
import { chapterMoveSchema, readIdParam } from '../../../utils/validation'
import { moveChapter } from '../../../utils/repository/worksRepository.ts'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterMoveSchema.parse(data))

  const moved = await moveChapter(chapterId, body.targetVolumeId)
  if (!moved) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  return moved
})
