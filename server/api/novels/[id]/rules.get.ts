/** 读取小说的校验规则。 */
export default defineEventHandler(async (event) => {
  const novelId = await readIdParam(event, '小说')
  return listValidationRules(novelId)
})
