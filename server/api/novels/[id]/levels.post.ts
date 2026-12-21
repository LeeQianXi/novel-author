/** 提交小说的设定层级。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  const body = await readValidatedBody(event, data => levelCreateSchema.parse(data))

  return createLevel({
    novelId,
    name: body.name,
    level: body.level,
    description: body.description ?? null
  })
})
