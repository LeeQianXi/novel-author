import { getStudioState, moveChapter } from '../../../mock/state'
import { chapterMoveSchema, readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const chapterId = await readIdParam(event, '章节')
  const body = await readValidatedBody(event, data => chapterMoveSchema.parse(data))

  const state = getStudioState()
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    throw createError({ statusCode: 404, statusMessage: '章节不存在' })
  }
  const project = state.projects.find(item => item.id === chapter.projectId)
  const target = project?.volumes.find(volume => volume.id === body.targetVolumeId)
  if (!project || !target) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不存在或不属于同一部小说' })
  }
  if (target.title === chapter.volume) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不能与当前卷相同' })
  }

  const moved = moveChapter(chapterId, target.id)
  if (!moved) {
    throw createError({ statusCode: 400, statusMessage: '移动章节失败' })
  }
  return moved
})
