import type { CoverKey, ProjectStatus, Volume, VolumeStatus } from '../../../../app/types/studio'
import { getStudioState, syncProjectVolumes, updateProject } from '../../../mock/state'

const projectStatuses: ProjectStatus[] = ['draft', 'serializing', 'completed']
const coverKeys: CoverKey[] = ['amber', 'jade', 'indigo', 'rose']
const volumeStatuses: VolumeStatus[] = ['planned', 'writing', 'completed']

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')

  if (!projectId) {
    throw createError({ statusCode: 400, statusMessage: '缺少小说 id' })
  }

  const state = getStudioState()
  const currentProject = state.projects.find(project => project.id === projectId)
  if (!currentProject) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  const body = await readBody<{
    title?: string
    genre?: string
    premise?: string
    status?: ProjectStatus
    cover?: CoverKey
    targetWords?: number
    volumes?: Array<{ id?: unknown, title?: unknown, description?: unknown, status?: unknown }>
  }>(event)
  const patch: Parameters<typeof updateProject>[1] = {}
  let volumeInputs: Volume[] | undefined

  if (body?.title !== undefined) {
    if (!body.title.trim()) {
      throw createError({ statusCode: 400, statusMessage: '作品名称不能为空' })
    }
    patch.title = body.title.trim()
  }

  if (body?.genre !== undefined) {
    if (!body.genre.trim()) {
      throw createError({ statusCode: 400, statusMessage: '作品类型不能为空' })
    }
    patch.genre = body.genre.trim()
  }

  if (body?.premise !== undefined) {
    patch.premise = body.premise.trim()
  }

  if (body?.status !== undefined) {
    if (!projectStatuses.includes(body.status)) {
      throw createError({ statusCode: 400, statusMessage: '作品状态无效' })
    }
    patch.status = body.status
  }

  if (body?.cover !== undefined) {
    if (!coverKeys.includes(body.cover)) {
      throw createError({ statusCode: 400, statusMessage: '封面色无效' })
    }
    patch.cover = body.cover
  }

  if (body?.targetWords !== undefined) {
    if (!Number.isFinite(body.targetWords) || body.targetWords <= 0) {
      throw createError({ statusCode: 400, statusMessage: '目标字数必须大于 0' })
    }
    patch.targetWords = body.targetWords
  }

  if (body?.volumes !== undefined) {
    if (!Array.isArray(body.volumes) || body.volumes.length === 0) {
      throw createError({ statusCode: 400, statusMessage: '至少保留一个卷' })
    }

    const ids = new Set<string>()
    const titles = new Set<string>()
    volumeInputs = []

    for (const volume of body.volumes) {
      if (typeof volume?.id !== 'string' || !volume.id.trim()) {
        throw createError({ statusCode: 400, statusMessage: '卷 id 不能为空' })
      }
      if (typeof volume.title !== 'string' || !volume.title.trim()) {
        throw createError({ statusCode: 400, statusMessage: '卷名称不能为空' })
      }
      if (typeof volume.status !== 'string' || !volumeStatuses.includes(volume.status as VolumeStatus)) {
        throw createError({ statusCode: 400, statusMessage: '卷状态无效' })
      }
      if (volume.description !== undefined && volume.description !== null && typeof volume.description !== 'string') {
        throw createError({ statusCode: 400, statusMessage: '卷说明格式无效' })
      }

      const id = volume.id.trim()
      const title = volume.title.trim()
      if (ids.has(id)) {
        throw createError({ statusCode: 400, statusMessage: '卷 id 重复' })
      }
      if (titles.has(title)) {
        throw createError({ statusCode: 409, statusMessage: `卷名称「${title}」已存在` })
      }

      ids.add(id)
      titles.add(title)
      volumeInputs.push({
        id,
        title,
        description: typeof volume.description === 'string' ? volume.description.trim() || null : null,
        status: volume.status as VolumeStatus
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
