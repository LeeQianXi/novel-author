/** 集中注册供 Agent 使用的动作。 */

registerPoolActions()
registerGoalActions()
registerWorkflowActions()
registerReferenceActions()

/** 获取动作 服务。 */
export function getActionService() {
  return actionService
}
