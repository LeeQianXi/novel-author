import type { CoverKey, ProjectStatus } from '../../../../app/types/studio'
import { updateProject } from '../../../mock/state'

const projectStatuses: ProjectStatus[] = ['draft', 'serializing', 'completed']
const coverKeys: CoverKey[] = ['amber', 'jade', 'indigo', 'rose']

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')

  if (!projectId) {
    throw createError({ statusCode: 400, statusMessage: '缺少小说 id' })
  }

  const body = await readBody<{
    title?: string
    genre?: string
    premise?: string
    status?: ProjectStatus
    cover?: CoverKey
    targetWords?: number
  }>(event)
  const patch: Parameters<typeof updateProject>[1] = {}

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

  const project = updateProject(projectId, patch)
  if (!project) {
    throw createError({ statusCode: 404, statusMessage: '小说不存在' })
  }

  return project
})
