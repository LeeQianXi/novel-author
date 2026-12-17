/** 更新小说的调度的主编工单绑定。 */
export default defineEventHandler(() => {
  throw createError({ statusCode: 410, statusMessage: '工单由 Agent 池自动领取，无需绑定 Leader' })
})
