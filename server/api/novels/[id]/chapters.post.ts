import { addChapter, getStudioState } from '../../../mock/state'

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')

  if (!projectId) {
    throw createError({ statusCode: 400, statusMessage: '缺少小说 id' })
  }

  const project = getStudioState().projects.find(item => item.id === projectId)
  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readBody<{ volumeId?: string, title?: string }>(event).catch(() => undefined)
  if (body?.volumeId && !project.volumes.some(volume => volume.id === body.volumeId)) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不存在' })
  }

  const chapter = addChapter(projectId, body ?? {})
  if (!chapter) {
    throw createError({ statusCode: 400, statusMessage: '小说没有可用的卷' })
  }
  return chapter
})
