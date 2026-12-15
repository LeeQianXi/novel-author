import { createProject } from '../mock/state'

export default defineEventHandler(async (event) => {
  const body = await readBody<Parameters<typeof createProject>[0]>(event)

  if (!body?.title?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'title 不能为空' })
  }

  const project = createProject({
    title: body.title,
    genre: body.genre ?? '',
    premise: body.premise ?? '',
    targetWords: Number(body.targetWords) || 0
  })

  return project
})
