import type { Volume } from '../../../../app/types/studio'
import { getStudioState, syncProjectVolumes, updateProject } from '../../../mock/state'
import { projectUpdateSchema, readIdParam } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const projectId = await readIdParam(event, '小说')

  const state = getStudioState()
  const currentProject = state.projects.find(project => project.id === projectId)
  if (!currentProject) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readValidatedBody(event, data => projectUpdateSchema.parse(data ?? {}))
  const patch: Parameters<typeof updateProject>[1] = {}
  let volumeInputs: Volume[] | undefined

  if (body.title !== undefined) {
    patch.title = body.title
  }

  if (body.genre !== undefined) {
    patch.genre = body.genre
  }

  if (body.premise !== undefined) {
    patch.premise = body.premise
  }

  if (body.status !== undefined) {
    patch.status = body.status
  }

  if (body.cover !== undefined) {
    patch.cover = body.cover
  }

  if (body.targetWords !== undefined) {
    patch.targetWords = body.targetWords
  }

  if (body.volumes !== undefined) {
    const ids = new Set<string>()
    const titles = new Set<string>()
    volumeInputs = []

    for (const volume of body.volumes) {
      if (ids.has(volume.id)) {
        throw createError({ statusCode: 400, statusMessage: '卷 id 重复' })
      }
      if (titles.has(volume.title)) {
        throw createError({ statusCode: 409, statusMessage: `卷名称「${volume.title}」已存在` })
      }

      ids.add(volume.id)
      titles.add(volume.title)
      const existingVolume = currentProject.volumes.find(item => item.id === volume.id)
      volumeInputs.push({
        id: volume.id,
        title: volume.title,
        description: typeof volume.description === 'string' ? volume.description.trim() || null : null,
        status: volume.status,
        sortOrder: existingVolume?.sortOrder ?? 0
      })
    }

    for (const oldVolume of currentProject.volumes) {
      if (
        !ids.has(oldVolume.id)
        && state.chapters.some(chapter => chapter.projectId === projectId && chapter.volume === oldVolume.title)
      ) {
        throw createError({ statusCode: 409, statusMessage: `卷「${oldVolume.title}」仍有章节，无法删除` })
      }
    }
  }

  const project = updateProject(projectId, patch)
  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  if (!volumeInputs) {
    return project
  }

  return syncProjectVolumes(projectId, volumeInputs) ?? project
})
