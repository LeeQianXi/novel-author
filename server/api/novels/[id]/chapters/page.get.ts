import { getChapterPage } from '../../../../mock/state'

export default defineEventHandler((event) => {
  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, statusMessage: '缺少小说 id' })
  }

  const query = getQuery(event)
  if (typeof query.volumeId !== 'string' || !query.volumeId) {
    throw createError({ statusCode: 400, statusMessage: '缺少卷 id' })
  }

  const page = Number(query.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 20)))
  if (!Number.isInteger(page) || page < 1) {
    throw createError({ statusCode: 400, statusMessage: '页码无效' })
  }
  if (!Number.isInteger(pageSize)) {
    throw createError({ statusCode: 400, statusMessage: '分页大小无效' })
  }

  const result = getChapterPage(projectId, query.volumeId, page, pageSize)
  if (!result) {
    throw createError({ statusCode: 404, statusMessage: '小说或卷不存在' })
  }
  return result
})
