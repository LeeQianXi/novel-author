/** 提交设定层级。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => levelCreateSchema.parse(data))

  return createLevel({
    novelId: body.novelId,
    name: body.name,
    level: body.level,
    description: body.description ?? null
  })
})
