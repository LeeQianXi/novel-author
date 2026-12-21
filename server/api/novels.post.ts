/** 提交小说。 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, data => novelCreateSchema.parse(data))
  return createNovel(body)
})
