import { getStudioState, migrateVolumeChapters } from '../../../mock/state'

export default defineEventHandler(async (event) => {
  const volumeId = getRouterParam(event, 'id')

  if (!volumeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少卷 id' })
  }

  const body = await readBody<{ targetVolumeId?: string }>(event)
  if (!body?.targetVolumeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少目标卷' })
  }
  if (body.targetVolumeId === volumeId) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不能与当前卷相同' })
  }

  const state = getStudioState()
  const sourceProject = state.projects.find(project => project.volumes.some(volume => volume.id === volumeId))
  const source = sourceProject?.volumes.find(volume => volume.id === volumeId)
  const targetProject = state.projects.find(project => project.volumes.some(volume => volume.id === body.targetVolumeId))
  const target = targetProject?.volumes.find(volume => volume.id === body.targetVolumeId)

  if (!sourceProject || !source) {
    throw createError({ statusCode: 404, statusMessage: '卷不存在' })
  }
  if (!targetProject || !target || targetProject.id !== sourceProject.id) {
    throw createError({ statusCode: 400, statusMessage: '目标卷不存在或不属于同一部小说' })
  }

  const migrated = migrateVolumeChapters(volumeId, body.targetVolumeId)
  return { migrated: migrated ?? 0 }
})
