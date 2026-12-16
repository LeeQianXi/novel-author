import { addChapter, getStudioState } from '../../../mock/state'
import { scheduleSourceEmbeddingRefresh } from '../../../utils/embeddingService'
import { chapterCreateSchema, readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')

  const project = getStudioState().projects.find(item => item.id === projectId)
  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => chapterCreateSchema.parse(data ?? {}))
  if (body.volumeId && !project.volumes.some(volume => volume.id === body.volumeId)) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不存在' })
  }

  const chapter = addChapter(projectId, body)
  if (!chapter) {
    throw createError({ statusCode: 400, statusMessage: '小说没有可用的卷' })
  }
  scheduleSourceEmbeddingRefresh('chapter', chapter.id)
  return chapter
})
