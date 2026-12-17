/** 集中注册供 Agent 使用的动作。 */
import { actionService } from './actionService'
import { registerGoalActions } from './serviceActions/goalActions.ts'
import { registerSchedulingActions } from './serviceActions/schedulingActions.ts'
import { registerWorkflowActions } from './serviceActions/workflowActions.ts'
import { registerReferenceActions } from './serviceActions/referenceActions.ts'

registerSchedulingActions()
registerGoalActions()
registerWorkflowActions()
registerReferenceActions()

/** 获取动作 服务。 */
export function getActionService() {
  return actionService
}
